import { asc, eq, inArray, isNull } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import { planPot } from '@shared/domain/plan-engine'
import type { MoneyByCurrency } from '@shared/domain/finance'
import {
  planCurrency,
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanKind,
  type PlanRepayment,
  type PlanSettings
} from '@shared/domain/plans'
import { fmtMonth } from '@shared/dates'
import { finPlans, planContributions } from '../../../db/schema'
import type { Orm } from '../../../db/client'
import type { EntityDescriptor } from '../../../core/registry'
import { SoftRepository } from '../../../core/soft-repository'
import { nextPosition } from '../../../core/ordering'
import { now, NotFoundError, UserError } from '../../../core/util'
import type { ModuleContext } from '../../context'
import { planImpact } from '../delete-impact'
import { add, r2 } from '../money'
import { KIND_LABEL, toPlan, type PlanRow, type PlanSources } from './model'

/** Plans' rows, contributions and «Уже відкладено» kept true as payments come in. */
export abstract class PlansStore {
  readonly descriptor: EntityDescriptor
  protected readonly repo: SoftRepository<PlanRow, Plan>

  constructor(
    protected readonly m: ModuleContext,
    protected readonly sources: PlanSources
  ) {
    this.descriptor = {
      type: 'finplan',
      table: finPlans,
      // Goals and sums of a person's money never go to an AI provider (chat ШІ, tag suggestions).
      aiPrivate: true,
      // The money put aside for a plan goes with it.
      deleteImpact: (ids) => planImpact(m.db.orm, ids),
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

  protected get db(): Orm {
    return this.m.db.orm
  }

  /** Every live plan by priority. */
  all(): Plan[] {
    return this.repo.listWhere([], [asc(finPlans.position), asc(finPlans.createdAt)])
  }

  protected targetCurrency(p: Parameters<typeof planCurrency>[0]): Currency {
    return planCurrency(p, this.settings().baseCurrency)
  }

  /* ───────── «Уже відкладено» restated ───────── */

  /** Every payoff plan, in the trash too (restored, it would count its money again). */
  private payoffRows(): Plan[] {
    return this.db.select().from(finPlans).where(eq(finPlans.kind, 'payoff')).all().map(toPlan)
  }

  /** Anything put aside to restate: the figure or a contribution after it. */
  protected hasPot(p: Plan): boolean {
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
  protected restate(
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

  protected contributionsOf(planIds: string[]): PlanContribution[] {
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
  protected checkContribution(planId: string, at: number, adding = true): void {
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
  protected checkNotInSaved(c: { planId: string; createdAt: number }): void {
    const row = this.db.select().from(finPlans).where(eq(finPlans.id, c.planId)).get()
    if (row?.savedAt != null && c.createdAt <= row.savedAt)
      throw new UserError(
        'Цей внесок уже входить в «Уже відкладено» — змініть саме поле в «Редагувати»'
      )
  }

  // Implemented by a later part of the class.
  abstract settings(): PlanSettings
  abstract context(): PlanContext
}
