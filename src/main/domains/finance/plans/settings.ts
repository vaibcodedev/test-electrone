import { eq } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import { forecastPlans, inHandLeftNow, type PlanForecast } from '@shared/domain/plan-engine'
import {
  addMonths,
  DEFAULT_PLAN_SETTINGS,
  inHandOf,
  monthOf,
  planSettingsPatchSchema,
  planSettingsSchema,
  type IncomeMode,
  type PlanContext,
  type PlanSettings
} from '@shared/domain/plans'
import { fmtMoney } from '@shared/money'
import { planSettings } from '../../../db/schema'
import { now, UserError } from '../../../core/util'
import { monthRange } from '../money'
import { SETTINGS_ID } from './model'
import { PlansStore } from './store'

/** The shared assumptions, the forecast and the plans in the calendar. */
export abstract class PlansSettings extends PlansStore {
  /* ───────── the forecast in main (calendar, reminders) ───────── */

  /** The answer of every plan now — computed, never stored. */
  forecast(): { ctx: PlanContext; f: PlanForecast } | null {
    if (!this.all().length) return null
    const ctx = this.context()
    return { ctx, f: forecastPlans(ctx) }
  }

  /**
   * Calendar: contributions put aside (done, on their day), and each plan's money for a month on the month's last day —
   * the current month's rest (done once put aside) and the later months of the schedule (≈).
   */
  calendarFeed(from: number, to: number): CalendarItem[] {
    const items: CalendarItem[] = []
    const plans = this.all()
    if (!plans.length) return items
    const titles = new Map(plans.map((p) => [p.id, p.title]))
    for (const c of this.contributionsOf(plans.map((p) => p.id)))
      if (c.at >= from && c.at <= to)
        items.push({
          key: `plan-contribution:${c.id}`,
          source: 'finance',
          ref: { type: 'finplan', id: c.planId },
          route: `/finance/plans?open=${c.planId}`,
          title: `Відкладено: ${titles.get(c.planId)} · ${fmtMoney(c.amount, c.currency)}`,
          startAt: c.at,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.finance,
          done: true
        })
    if (to < monthRange(monthOf(now()))[0]) return items
    const fc = this.forecast()
    if (!fc) return items
    const { ctx, f } = fc
    for (const r of f.plans) {
      if (r.status !== 'fits' && r.status !== 'short') continue
      const title = titles.get(r.id)
      const payoff = r.kind === 'payoff'
      for (const m of f.months) {
        if (m.month < r.start || m.month > r.deadline) continue
        const at = new Date(monthRange(m.month)[1]).setHours(12, 0, 0, 0)
        if (at < from || at > to) continue
        const row = m.plans.find((x) => x.id === r.id)
        const current = m.month === ctx.month
        // Payoff: the extra on top of the required payments (those are the debts' own items). Saving: this month — what
        // is still to put aside of its share; later — the schedule.
        const amount = payoff
          ? (row?.base ?? 0) + (row?.saved ?? 0)
          : current
            ? r.month
              ? Math.max(0, r.month.plan - r.month.done)
              : 0
            : (row?.native ?? 0)
        if (amount < 1 && !(current && r.month && r.month.done > 0)) continue
        items.push({
          key: `plan-month:${r.id}:${m.month}`,
          source: 'finance',
          ref: { type: 'finplan', id: r.id },
          route: `/finance/plans?open=${r.id}`,
          title:
            amount < 1
              ? `${payoff ? 'Внесено за планом' : 'Відкладено за планом'}: ${title}`
              : `${payoff ? 'Внести понад мінімум' : 'Відкласти'}: ${title} · ≈ ${fmtMoney(Math.round(amount), r.currency)}`,
          startAt: at,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.finance,
          done: amount < 1
        })
      }
    }
    return items
  }

  /**
   * Morning reminder in the last 3 days of a month: plans whose share of this month is not put aside yet. A count only —
   * names and sums never go into a system notification.
   */
  behindNow(at: number): number {
    const d = new Date(at)
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    if (last - d.getDate() > 2) return 0
    const fc = this.forecast()
    if (!fc) return 0
    return fc.f.plans.filter((r) => r.month && r.month.plan - r.month.done >= 1).length
  }

  /* ───────── assumptions ───────── */

  settings(): PlanSettings {
    const row = this.db.select().from(planSettings).where(eq(planSettings.id, SETTINGS_ID)).get()
    if (!row) return DEFAULT_PLAN_SETTINGS
    // Through the schema: a stored value from an older version can't break the engine.
    const parsed = planSettingsSchema.safeParse({
      baseCurrency: row.baseCurrency,
      incomeMode: row.incomeMode as IncomeMode,
      incomeOwn: row.incomeOwn,
      margin: row.margin,
      rates: row.rates,
      otherSpending: row.otherSpending,
      inHand: row.inHand,
      inHandMonth: row.inHandMonth,
      inHandAt: row.inHandAt
    })
    return parsed.success ? parsed.data : DEFAULT_PLAN_SETTINGS
  }

  protected setSettings(patch: unknown): PlanSettings {
    const p = planSettingsPatchSchema.parse(patch)
    delete p.inHandMonth
    delete p.inHandAt
    if (p.inHand !== undefined) p.inHand = this.keepTaken(p.inHand)
    const next = planSettingsSchema.parse({
      ...this.settings(),
      ...p,
      // Money in hand is for the month it is set in: the month (and the moment) is stamped here, never taken from the
      // caller — contributions recorded after it come off it.
      ...(p.inHand !== undefined ? { inHandMonth: monthOf(now()), inHandAt: now() } : {})
    })
    next.inHand = [...new Map(next.inHand.map((h) => [h.currency, h])).values()].filter(
      (h) => h.amount > 0
    )
    // One rate row per currency, one spending row per currency: the last one given wins.
    next.rates = [...new Map(next.rates.map((r) => [r.currency, r])).values()].filter(
      (r) => r.currency !== next.baseCurrency && (r.sell !== null || r.buy !== null)
    )
    next.otherSpending = [
      ...new Map(next.otherSpending.map((o) => [o.currency, o])).values()
    ].filter((o) => o.amount > 0)
    const values = { ...next, updatedAt: now() }
    this.db
      .insert(planSettings)
      .values({ id: SETTINGS_ID, ...values })
      .onConflictDoUpdate({ target: planSettings.id, set: values })
      .run()
    return this.settings()
  }

  /**
   * Money in hand set again: a currency sent with the figure it was stated with (untouched — a client that shows the
   * stated figures, or the same row resent) keeps only what is left of it, since what was put aside or paid beyond the
   * required meanwhile is gone; the new stamp would otherwise bring it back. A changed figure is the person's new word.
   */
  private keepTaken(
    rows: { currency: Currency; amount: number }[]
  ): { currency: Currency; amount: number }[] {
    const stated = new Map(
      inHandOf(this.settings(), monthOf(now())).map((h) => [h.currency, h.amount])
    )
    if (!stated.size) return rows
    let left: { currency: Currency; amount: number }[] | null | undefined
    return rows.map((h) => {
      const was = stated.get(h.currency)
      if (was === undefined || Math.abs(h.amount - was) > 0.005) return h
      left ??= inHandLeftNow(this.context())
      if (!left)
        throw new UserError(
          'Спершу вкажіть курси в плані: без них не видно, скільки лишилось грошей на витрати'
        )
      return {
        currency: h.currency,
        amount: left.find((x) => x.currency === h.currency)?.amount ?? 0
      }
    })
  }

  /* ───────── context for the engine ───────── */

  /** Full past months (oldest first), at most `count`, none before `first` (yyyy-mm; null — no records at all). */
  protected fullMonths(count: number, first: string | null, current: string): string[] {
    if (!first) return []
    const out: string[] = []
    for (let k = count; k >= 1; k--) {
      const month = addMonths(current, -k)
      if (month >= first) out.push(month)
    }
    return out
  }

  protected firstMonthOf(values: (number | null | undefined)[]): string | null {
    const ts = values.filter((v): v is number => typeof v === 'number')
    return ts.length ? monthOf(Math.min(...ts)) : null
  }
}
