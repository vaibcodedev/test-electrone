/**
 * Фінанси › Фінплани: a registry entity (trash, Ctrl+K, pins, links, export) kept away from AI (`aiPrivate`). A plan
 * stores only what was asked; `context` collects the finances the engine counts from (shared/domain/plan-engine), so an
 * answer is never stored and never goes stale. Amounts and titles are never logged. «Відкласти» are facts of their own
 * (`plan_contributions`); a payoff plan's «Внести платіж» is a repayment in Борги, never a second record of that money.
 */
import { and, asc, eq, gte, inArray, isNull, lte, min } from 'drizzle-orm'
import type { PlansApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import {
  forecastPlans,
  inHandLeftNow,
  planPot,
  type PlanForecast
} from '@shared/domain/plan-engine'
import {
  livingRows,
  type Expense,
  type ExpenseCategory,
  type IncomeRow,
  type LivingLimit,
  type MoneyByCurrency
} from '@shared/domain/finance'
import {
  addMonths,
  cashBalanceInputSchema,
  cashBalancePatchSchema,
  DEFAULT_PLAN_SETTINGS,
  HISTORY_MONTHS,
  inHandOf,
  latestDeadline,
  TOO_FAR,
  monthOf,
  planContributionInputSchema,
  planContributionPatchSchema,
  planCurrency,
  planInputSchema,
  planListQuerySchema,
  planPatchSchema,
  planProblem,
  planSettingsPatchSchema,
  planSettingsSchema,
  PLAN_KIND_LABEL,
  type CashBalance,
  type DebtOrder,
  type IncomeMode,
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanDebt,
  type PlanKind,
  type PlanRepayment,
  type PlanSettings
} from '@shared/domain/plans'
import { fmtMonth } from '@shared/dates'
import {
  cashBalances,
  expenses,
  finPlans,
  incomes,
  planContributions,
  planSettings,
  regularIncomes,
  subscriptions,
  withdrawals
} from '../../db/schema'
import type { Orm } from '../../db/client'
import type { EntityDescriptor } from '../../core/registry'
import { SoftRepository } from '../../core/soft-repository'
import { nextPosition, reorder } from '../../core/ordering'
import { newId, now, NotFoundError, UserError } from '../../core/util'
import { idArg, orderedIds, updateArgs, type ModuleContext } from '../context'
import { add, monthRange, r2 } from './money'

type PlanRow = typeof finPlans.$inferSelect

const KIND_LABEL: Record<PlanKind, string> = PLAN_KIND_LABEL
const SETTINGS_ID = 'main'

/** What plans read from the rest of Фінанси (FinanceModule hands its own methods, no globals). */
export interface PlanSources {
  /** Paid contract payments net of the platform fee. */
  contractIncome(from: number, to: number): IncomeRow[]
  /** My expenses (client-paid regular payments left out, debt interest included with `debtId`). */
  expensesIn(from: number, to: number): Expense[]
  creditPurchases(from: number, to: number): { currency: Currency; cost: number }[]
  livingLimits(): LivingLimit[]
  debts(): { owe: PlanDebt[]; owed: PlanContext['owed'] }
  /** Repayments of «Я винен» debts recorded or dated since `since` (closed and trashed debts too). */
  repayments(since: number): PlanRepayment[]
}

function toPlan(r: PlanRow): Plan {
  return {
    id: r.id,
    title: r.title,
    kind: r.kind as PlanKind,
    amount: r.amount,
    currency: r.currency as Currency,
    deadline: r.deadline,
    startMonth: r.startMonth,
    saved: r.saved,
    savedCurrency: (r.savedCurrency as Currency | null) ?? null,
    savedAt: r.savedAt,
    cushionMonths: r.cushionMonths,
    debtIds: r.debtIds ?? null,
    debtOrder: r.debtOrder as DebtOrder,
    note: r.note,
    position: r.position,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  }
}

export class Plans {
  readonly descriptor: EntityDescriptor
  private readonly repo: SoftRepository<PlanRow, Plan>

  constructor(
    private readonly m: ModuleContext,
    private readonly sources: PlanSources
  ) {
    this.descriptor = {
      type: 'finplan',
      table: finPlans,
      // Goals and sums of a person's money never go to an AI provider (chat ШІ, tag suggestions).
      aiPrivate: true,
      searchDoc: (r) => ({ title: r.title, body: r.note }),
      summary: (r) => ({
        title: r.title,
        subtitle: `${KIND_LABEL[r.kind as PlanKind] ?? 'Фінплан'} · до ${fmtMonth(r.deadline)}`
      }),
      // Back from the trash it goes last: plans made meanwhile keep the money they were promised.
      onRestore: (r) => {
        this.db
          .update(finPlans)
          .set({ position: nextPosition(this.m.db, finPlans.position, isNull(finPlans.deletedAt)) })
          .where(eq(finPlans.id, r.id))
          .run()
      },
      // «Скасувати» back to another kind or other debts: the payments taken from «Уже відкладено» since stay taken — the
      // snapshot's figure may not hold more than what was there just before.
      afterRevert: (row, before) => {
        const after = toPlan(row as PlanRow)
        const prev = toPlan(before as PlanRow)
        const sameDebts =
          after.kind === prev.kind && JSON.stringify(after.debtIds) === JSON.stringify(prev.debtIds)
        const sameFigure =
          after.saved === prev.saved &&
          after.savedAt === prev.savedAt &&
          after.savedCurrency === prev.savedCurrency
        if (sameDebts && sameFigure) return
        // The person's own new figure in the session is undone as theirs; one the app fixed (money paid) is not.
        if (sameDebts && !(before as PlanRow).savedAuto) return
        const was = planPot(this.potContext(prev), prev)
        const is = planPot(this.potContext(after), after)
        if (!was || !is)
          throw new UserError(
            'Спершу вкажіть курси в плані: без них не видно, скільки лишилось в «Уже відкладено»'
          )
        if (is.base <= was.base + 0.005) return
        this.db
          .update(finPlans)
          .set({
            saved: Math.max(0, r2(was.field)),
            savedCurrency: was.currency,
            savedAt: now(),
            savedAuto: true
          })
          .where(eq(finPlans.id, after.id))
          .run()
      },
      // Purged for good: its contributions go with it (in the trash they stay, and come back with it).
      onPurge: (r) => {
        this.db.delete(planContributions).where(eq(planContributions.planId, r.id)).run()
      },
      // The plan's question in words and the contributions; the answer is computed in the app and isn't exported.
      exportBody: (r) => {
        const p = toPlan(r as PlanRow)
        const day = (ts: number): string => new Date(ts).toLocaleDateString('uk-UA')
        const list = this.contributionsOf([p.id])
        return [
          '## План',
          '',
          `- Тип: ${KIND_LABEL[p.kind]}`,
          ...(p.kind !== 'payoff' && p.amount ? [`- Сума: ${p.amount} ${p.currency}`] : []),
          ...(p.cushionMonths ? [`- Місяців обов’язкових витрат: ${p.cushionMonths}`] : []),
          ...(p.saved
            ? [
                `- Уже відкладено: ${p.saved} ${p.savedCurrency ?? this.targetCurrency(p)}${p.savedAt ? ` (станом на ${day(p.savedAt)})` : ''}${p.kind === 'payoff' ? ' (на ці борги)' : ''}`
              ]
            : []),
          `- З ${fmtMonth(p.startMonth)} до ${fmtMonth(p.deadline)}`,
          '',
          ...(list.length
            ? [
                '## Внески',
                '',
                '| Дата | Сума |',
                '|---|---|',
                ...list.map((c) => `| ${day(c.at)} | ${c.amount} ${c.currency} |`),
                ''
              ]
            : [])
        ]
      }
    }
    this.repo = new SoftRepository<PlanRow, Plan>(m.repo, this.descriptor, (r) => toPlan(r))
  }

  private get db(): Orm {
    return this.m.db.orm
  }

  /** Every live plan by priority. */
  all(): Plan[] {
    return this.repo.listWhere([], [asc(finPlans.position), asc(finPlans.createdAt)])
  }

  private targetCurrency(p: Parameters<typeof planCurrency>[0]): Currency {
    return planCurrency(p, this.settings().baseCurrency)
  }

  /* ───────── «Уже відкладено» restated ───────── */

  /** Every payoff plan, in the trash too (restored, it would count its money again). */
  private payoffRows(): Plan[] {
    return this.db.select().from(finPlans).where(eq(finPlans.kind, 'payoff')).all().map(toPlan)
  }

  /** Anything put aside to restate: the figure or a contribution after it. */
  private hasPot(p: Plan): boolean {
    return (
      p.saved > 0 ||
      this.contributionsOf([p.id]).some((c) => p.savedAt == null || c.createdAt > p.savedAt)
    )
  }

  /** The context a plan's put-aside money is counted in: its own contributions and the repayments since it was stated. */
  private potContext(p: Plan): PlanContext {
    return {
      ...this.context(),
      plans: [p],
      contributions: this.contributionsOf([p.id]),
      repayments: this.sources.repayments(Math.min(p.createdAt, p.savedAt ?? p.createdAt))
    }
  }

  /**
   * «Уже відкладено» stated anew as what is there now (savedAt = now): the payments and contributions so far are fixed
   * inside the figure, so a change of the plan's kind or debts, a debt purged or an old payment made bigger never makes
   * spent money count again. `extra` — repayments to take off as well. null — a rate it needs is missing.
   */
  private restate(
    p: Plan,
    extra: PlanRepayment[] = []
  ): { saved: number; savedCurrency: Currency; savedAt: number } | null {
    const pot = planPot(this.potContext(p), p, extra)
    return pot
      ? { saved: Math.max(0, r2(pot.field)), savedCurrency: pot.currency, savedAt: now() }
      : null
  }

  /** Writes a restated figure to a plan (in the trash too); without the rate nothing is kept — never money twice. */
  /**
   * Writes a restated figure to a plan (in the trash too). Without a rate it needs the change is refused — never a
   * guess and never the person's figure wiped: the debt edit rolls back, the purge is skipped (the debt stays in the
   * trash until the rate is set).
   */
  private writeRestated(p: Plan, extra: PlanRepayment[] = []): void {
    const r = this.restate(p, extra)
    if (!r)
      throw new UserError(
        'Спершу вкажіть курси у фінплані боргів: без них не видно, скільки лишилось в «Уже відкладено»'
      )
    this.db
      .update(finPlans)
      .set({ ...r, savedAuto: true, updatedAt: now() })
      .where(eq(finPlans.id, p.id))
      .run()
  }

  /** Before a debt is purged (its history goes): payoff plans whose pot its payments came off keep them taken. */
  beforeDebtPurge(debtId: string): void {
    for (const p of this.payoffRows()) {
      if (p.debtIds && !p.debtIds.includes(debtId)) continue
      const counted = this.sources
        .repayments(Math.min(p.createdAt, p.savedAt ?? p.createdAt))
        .some((r) => r.debtId === debtId && (p.savedAt == null || r.createdAt > p.savedAt))
      if (counted && this.hasPot(p)) this.writeRestated(p)
    }
  }

  /**
   * A repayment changed: one recorded before a payoff plan's «Уже відкладено» was stated isn't taken from it, but what it
   * grew by now is — the pot is restated with the increase taken off (a smaller or deleted one is a correction).
   */
  repaymentEdited(
    before: Pick<PlanRepayment, 'amount' | 'createdAt'> & { kind: string },
    after: Pick<PlanRepayment, 'debtId' | 'amount' | 'at' | 'currency'> & { kind: string }
  ): void {
    if (after.kind !== 'repay') return
    const grew = r2(before.kind === 'repay' ? after.amount - before.amount : after.amount)
    if (grew <= 0.005) return
    const increase: PlanRepayment = {
      id: 'increase',
      debtId: after.debtId,
      debtTitle: '',
      currency: after.currency,
      at: after.at,
      amount: grew,
      charge: null,
      spent: null,
      spentCurrency: null,
      forMonth: null,
      createdAt: Number.MAX_SAFE_INTEGER,
      trashed: false
    }
    for (const p of this.payoffRows()) {
      if (p.savedAt == null || before.createdAt > p.savedAt) continue
      if (p.debtIds && !p.debtIds.includes(after.debtId)) continue
      if (this.hasPot(p)) this.writeRestated(p, [increase])
    }
  }

  /* ───────── contributions ───────── */

  private contributionsOf(planIds: string[]): PlanContribution[] {
    const out: PlanContribution[] = []
    for (let i = 0; i < planIds.length; i += 500)
      for (const r of this.db
        .select()
        .from(planContributions)
        .where(inArray(planContributions.planId, planIds.slice(i, i + 500)))
        .orderBy(asc(planContributions.at), asc(planContributions.createdAt))
        .all())
        out.push({ ...r, currency: r.currency as Currency })
    return out
  }

  /** Contributions of live plans dated in [from, to], per currency (the weekly review): put aside, never spent. */
  contributedIn(from: number, to: number): MoneyByCurrency {
    const out: MoneyByCurrency = {}
    for (const c of this.contributionsOf(this.all().map((p) => p.id)))
      if (c.at >= from && c.at <= to) add(out, c.currency, c.amount)
    return out
  }

  /** A contribution's own rules: a live plan that saves (a payoff plan pays its debts instead), never a future day. */
  private checkContribution(planId: string, at: number, adding = true): void {
    const p = this.repo.get(planId)
    if (!p) throw new NotFoundError('finplan', planId)
    if (adding && p.kind === 'payoff')
      throw new UserError(
        'У плані «Закрити борги» гроші вносяться платежем у борг: «Внести платіж»'
      )
    if (at > new Date(new Date(now()).setHours(23, 59, 59, 999)).getTime())
      throw new UserError('Дата внеску — не пізніше сьогодні')
  }

  /**
   * A contribution recorded before «Уже відкладено» was last stated is inside that figure: changing or deleting it would
   * change nothing (or, made bigger, count money twice), so it is the figure that changes.
   */
  private checkNotInSaved(c: { planId: string; createdAt: number }): void {
    const row = this.db.select().from(finPlans).where(eq(finPlans.id, c.planId)).get()
    if (row?.savedAt != null && c.createdAt <= row.savedAt)
      throw new UserError(
        'Цей внесок уже входить в «Уже відкладено» — змініть саме поле в «Редагувати»'
      )
  }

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
          title: `Відкладено: ${titles.get(c.planId)} · ${c.amount} ${c.currency}`,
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
              : `${payoff ? 'Внести понад мінімум' : 'Відкласти'}: ${title} · ≈ ${Math.round(amount)} ${r.currency}`,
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

  private setSettings(patch: unknown): PlanSettings {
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
  private fullMonths(count: number, first: string | null, current: string): string[] {
    if (!first) return []
    const out: string[] = []
    for (let k = count; k >= 1; k--) {
      const month = addMonths(current, -k)
      if (month >= first) out.push(month)
    }
    return out
  }

  private firstMonthOf(values: (number | null | undefined)[]): string | null {
    const ts = values.filter((v): v is number => typeof v === 'number')
    return ts.length ? monthOf(Math.min(...ts)) : null
  }

  context(): PlanContext {
    // Midnight: the same answer all day, so an unchanged context keeps its identity in the renderer's cache.
    const at = new Date(new Date(now()).setHours(0, 0, 0, 0)).getTime()
    const month = monthOf(at)
    const settings = this.settings()
    const base = settings.baseCurrency

    // Income: the median looks only at full months since the first income ever written down.
    const firstIncome = this.firstMonthOf([
      this.sources.contractIncome(0, at).at(-1)?.paidAt,
      this.db
        .select({ v: min(incomes.at) })
        .from(incomes)
        .get()?.v
    ])
    const incomeHistory = this.fullMonths(HISTORY_MONTHS, firstIncome, month).map((m) => {
      const [from, to] = monthRange(m)
      const contracts: MoneyByCurrency = {}
      for (const i of this.sources.contractIncome(from, to)) add(contracts, i.currency, i.net)
      const oneOff: MoneyByCurrency = {}
      // A regular income marked «Отримано» is counted as a regular one: never a second time in the median.
      for (const i of this.db
        .select()
        .from(incomes)
        .where(and(gte(incomes.at, from), lte(incomes.at, to), isNull(incomes.regularId)))
        .all())
        add(oneOff, i.currency as Currency, i.amount)
      return { month: m, contracts, oneOff }
    })

    // Withdrawals: the average fee of a year, and the latest rate into the base currency.
    const yearAgo = monthRange(addMonths(month, -12))[0]
    const wd = this.db.select().from(withdrawals).where(gte(withdrawals.at, yearAgo)).all()
    const fee = new Map<Currency, { fee: number; amount: number }>()
    for (const w of wd) {
      const c = w.currency as Currency
      const cur = fee.get(c) ?? { fee: 0, amount: 0 }
      fee.set(c, { fee: cur.fee + w.fee, amount: cur.amount + w.amount })
    }
    const lastRates = new Map<Currency, { rate: number; at: number }>()
    for (const w of this.db
      .select()
      .from(withdrawals)
      .where(eq(withdrawals.receivedCurrency, base))
      .all()) {
      const c = w.currency as Currency
      // A rate of exactly 1 between two currencies is a placeholder of old withdrawals, never a real rate.
      if (c === base || !(w.rate > 0) || w.rate === 1) continue
      const prev = lastRates.get(c)
      if (!prev || w.at > prev.at) lastRates.set(c, { rate: w.rate, at: w.at })
    }

    // Spending: full months since the first expense.
    const firstExpense = this.firstMonthOf([
      this.db
        .select({ v: min(expenses.at) })
        .from(expenses)
        .get()?.v
    ])
    const limits = this.sources.livingLimits()
    const limited = new Set(limits.map((l) => `${l.category}:${l.currency}`))
    const livingHistory = this.fullMonths(3, firstExpense, month).map((m) => {
      const [from, to] = monthRange(m)
      return {
        month: m,
        spent: livingRows(limits, this.sources.expensesIn(from, to)).map((r) => ({
          category: r.category as ExpenseCategory,
          currency: r.currency,
          amount: r.spent
        }))
      }
    })
    const otherHistory = this.fullMonths(HISTORY_MONTHS, firstExpense, month).map((m) => {
      const [from, to] = monthRange(m)
      const sums = new Map<
        string,
        { category: ExpenseCategory; currency: Currency; amount: number }
      >()
      const put = (category: ExpenseCategory, currency: Currency, amount: number): void => {
        const k = `${category}:${currency}`
        const cur = sums.get(k) ?? { category, currency, amount: 0 }
        cur.amount = Math.round((cur.amount + amount) * 100) / 100
        sums.set(k, cur)
      }
      // Not what a regular payment created, not debt interest (it is inside the debt payments), not a limited
      // category (the limit already covers it): nothing is subtracted twice.
      for (const e of this.sources.expensesIn(from, to))
        if (!e.subscriptionId && !e.debtId && !limited.has(`${e.category}:${e.currency}`))
          put(e.category, e.currency, e.amount)
      for (const c of this.sources.creditPurchases(from, to)) put('connects', c.currency, c.cost)
      return { month: m, spent: [...sums.values()] }
    })

    const debts = this.sources.debts()
    const plans = this.all()
    // Repayments matter to payoff plans from when their «Уже відкладено» was stated (and as their history).
    const payoff = plans.filter((p) => p.kind === 'payoff')
    // …and to the money in hand from when it was stated (what was paid beyond the required since comes off it).
    const handSince =
      settings.inHandMonth === month && settings.inHand.length
        ? (settings.inHandAt ?? monthRange(month)[0])
        : null
    const starts = [
      ...payoff.map((p) => Math.min(p.createdAt, p.savedAt ?? p.createdAt)),
      ...(handSince === null ? [] : [handSince])
    ]
    const since = starts.length ? Math.min(...starts) : null
    return {
      now: at,
      month,
      settings,
      regularIncomes: this.db
        .select()
        .from(regularIncomes)
        .where(eq(regularIncomes.active, true))
        .all()
        .map((r) => ({
          id: r.id,
          title: r.title,
          amount: r.amount,
          currency: r.currency as Currency,
          day: r.day,
          active: r.active,
          startedAt: r.startedAt
        })),
      incomeHistory,
      withdrawalFees: [...fee]
        .filter(([, v]) => v.amount > 0)
        .map(([currency, v]) => ({ currency, share: Math.min(1, v.fee / v.amount) })),
      lastRates: [...lastRates].map(([currency, v]) => ({ currency, ...v })),
      regularPayments: this.db
        .select()
        .from(subscriptions)
        .where(and(eq(subscriptions.active, true), eq(subscriptions.ownExpense, true)))
        .all()
        .map((s) => ({
          id: s.id,
          title: s.title,
          amount: s.amount,
          currency: s.currency as Currency,
          period: s.period as 'monthly' | 'yearly',
          essential: s.essential,
          startedAt: s.startedAt
        })),
      livingLimits: limits.map((l) => ({
        id: l.id,
        category: l.category,
        currency: l.currency,
        amount: l.amount
      })),
      livingHistory,
      otherHistory,
      debts: debts.owe,
      owed: debts.owed,
      balances: this.balances(),
      current: this.currentMonth(month, limits),
      plans,
      contributions: this.contributionsOf(plans.map((p) => p.id)),
      repayments: since === null ? [] : this.sources.repayments(since)
    }
  }

  /** What already happened in the current month: received regular incomes, paid regular payments, living spent. */
  private currentMonth(month: string, limits: LivingLimit[]): PlanContext['current'] {
    const [from, to] = monthRange(month)
    const spent = this.sources.expensesIn(from, to)
    return {
      receivedRegular: this.db
        .select({ id: incomes.regularId })
        .from(incomes)
        .where(eq(incomes.regularMonth, month))
        .all()
        .map((r) => r.id)
        .filter((id): id is string => !!id),
      paidRegular: [
        ...new Set(spent.map((e) => e.subscriptionId).filter((id): id is string => !!id))
      ],
      livingSpent: livingRows(limits, spent).map((r) => ({
        category: r.category as ExpenseCategory,
        currency: r.currency,
        amount: r.spent
      }))
    }
  }

  /* ───────── balances ───────── */

  balances(): CashBalance[] {
    return this.db
      .select()
      .from(cashBalances)
      .orderBy(asc(cashBalances.createdAt))
      .all()
      .map((r) => ({ ...r, currency: r.currency as Currency }))
  }

  /* ───────── writes ───────── */

  private check(p: Parameters<typeof planProblem>[0]): void {
    const problem = planProblem(p)
    if (problem) throw new UserError(problem)
    if (p.deadline > latestDeadline(monthOf(now()))) throw new UserError(TOO_FAR)
  }

  api(): PlansApi {
    return {
      list: async (query) => {
        const q = planListQuerySchema.parse(query ?? {})
        return this.repo.listWhere(
          [],
          [asc(finPlans.position), asc(finPlans.createdAt)],
          q.limit,
          q.offset
        )
      },
      get: async (id) => this.repo.get(idArg.parse(id)),
      create: async (input) => {
        const data = planInputSchema.parse(input)
        this.check(data)
        // A new plan goes last: the plans already there keep the money they were promised.
        const position = nextPosition(this.m.db, finPlans.position, isNull(finPlans.deletedAt))
        return this.repo.insert({
          ...data,
          savedCurrency: data.savedCurrency ?? this.targetCurrency(data),
          savedAt: now(),
          savedAuto: false,
          position
        })
      },
      update: async (args) => {
        const { id, patch } = updateArgs(planPatchSchema).parse(args)
        const cur = this.repo.get(id)
        if (!cur) throw new NotFoundError('finplan', id)
        // A currency alone would read the stored figure in another currency: it comes with the amount it is for.
        if (
          patch.savedCurrency !== undefined &&
          patch.saved === undefined &&
          cur.saved > 0 &&
          patch.savedCurrency !== (cur.savedCurrency ?? this.targetCurrency(cur))
        )
          throw new UserError('Валюту «Уже відкладено» змінюйте разом із сумою')
        // A new kind or other debts change which payments come off «Уже відкладено»: it is restated first, so money
        // already paid stays taken (every write path — the form, an option, «Скасувати» — goes through here or afterRevert).
        const potMoves =
          (patch.kind !== undefined && patch.kind !== cur.kind) ||
          (patch.debtIds !== undefined &&
            JSON.stringify(patch.debtIds) !== JSON.stringify(cur.debtIds))
        let restated: { saved: number; savedCurrency: Currency; savedAt: number } | null = null
        if (potMoves && patch.saved === undefined && this.hasPot(cur)) {
          restated = this.restate(cur)
          if (!restated)
            throw new UserError(
              'Спершу вкажіть курси в плані: без них не видно, скільки лишилось в «Уже відкладено»'
            )
        }
        const next = { ...cur, ...patch, ...(restated ?? {}) }
        this.check(next)
        // «Уже відкладено» keeps its currency when the kind or the currency changes; an empty one follows the target.
        const savedCurrency =
          next.saved > 0 || patch.savedCurrency
            ? (patch.savedCurrency ??
              restated?.savedCurrency ??
              cur.savedCurrency ??
              this.targetCurrency(cur))
            : this.targetCurrency(next)
        return this.repo.patch(id, {
          ...patch,
          ...(restated ?? {}),
          savedCurrency,
          // Stated anew: what was put aside or paid before now is inside the figure.
          ...(patch.saved !== undefined
            ? { savedAt: now(), savedAuto: false }
            : restated
              ? { savedAuto: true }
              : {})
        })
      },
      contribute: async (input) => {
        const data = planContributionInputSchema.parse(input)
        this.checkContribution(data.planId, data.at)
        const ts = now()
        const row = this.db
          .insert(planContributions)
          .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
          .returning()
          .get()
        this.repo.touch(data.planId)
        return { ...row, currency: row.currency as Currency }
      },
      updateContribution: async (args) => {
        const { id, patch } = updateArgs(planContributionPatchSchema).parse(args)
        const cur = this.db
          .select()
          .from(planContributions)
          .where(eq(planContributions.id, id))
          .get()
        if (!cur) throw new NotFoundError('Внесок', id)
        this.checkContribution(cur.planId, patch.at ?? cur.at, false)
        this.checkNotInSaved(cur)
        const row = this.db
          .update(planContributions)
          .set({ ...patch, updatedAt: now() })
          .where(eq(planContributions.id, id))
          .returning()
          .get()!
        this.repo.touch(cur.planId)
        return { ...row, currency: row.currency as Currency }
      },
      removeContribution: async (id) => {
        const cur = this.db
          .select()
          .from(planContributions)
          .where(eq(planContributions.id, idArg.parse(id)))
          .get()
        if (!cur) return
        this.checkNotInSaved(cur)
        this.db.delete(planContributions).where(eq(planContributions.id, cur.id)).run()
        this.repo.touch(cur.planId)
      },
      remove: async (id) => this.repo.softDelete(idArg.parse(id)),
      reorder: async (ids) => {
        reorder(this.m.db, finPlans, finPlans.id, orderedIds.parse(ids))
      },
      context: async () => this.context(),
      assumptions: async () => this.settings(),
      setAssumptions: async (patch) => this.setSettings(patch),
      balances: async () => this.balances(),
      createBalance: async (input) => {
        const data = cashBalanceInputSchema.parse(input)
        const ts = now()
        const row = this.db
          .insert(cashBalances)
          .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
          .returning()
          .get()
        return { ...row, currency: row.currency as Currency }
      },
      updateBalance: async (args) => {
        const { id, patch } = updateArgs(cashBalancePatchSchema).parse(args)
        const row = this.db
          .update(cashBalances)
          .set({ ...patch, updatedAt: now() })
          .where(eq(cashBalances.id, id))
          .returning()
          .get()
        if (!row) throw new NotFoundError('Залишок', id)
        return { ...row, currency: row.currency as Currency }
      },
      removeBalance: async (id) => {
        this.db
          .delete(cashBalances)
          .where(eq(cashBalances.id, idArg.parse(id)))
          .run()
      }
    }
  }
}
