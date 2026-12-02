/** «Уже відкладено»: money already put aside, as of today. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import { monthOf, planCurrency, type Plan, type PlanContext, type PlanRepayment } from '../plans'
import { prepare } from './prepare'
import { rateMissing, resolveRates } from './rates'
import type { Prepared, SavedMoney } from './state'

/**
 * A plan's put-aside money now, with only the rates it needs: the «Уже відкладено» field (`field`, in `currency`), its
 * value in the target's currency (`now`; payoff: base) and in the base one (`base`), and a payoff plan's payments taken
 * from it (`spent`, base). `extra` — repayments to count as recorded after it. null — a rate it needs is missing. Main
 * restates «Уже відкладено» with it before anything could make spent money count again.
 */
export function planPot(
  ctx: PlanContext,
  p: Plan,
  extra: PlanRepayment[] = []
): { field: number; currency: Currency; now: number; base: number; spent: number } | null {
  const c = extra.length ? { ...ctx, repayments: [...(ctx.repayments ?? []), ...extra] } : ctx
  const base = c.settings.baseCurrency
  const target = planCurrency(p, base)
  const own = p.savedCurrency ?? target
  const buying = new Set<Currency>([target])
  for (const r of laterRepayments(c, p))
    if (!(r.spentCurrency === base && r.spent)) buying.add(r.currency)
  buying.delete(base)
  const used = new Set<Currency>([
    own,
    target,
    ...buying,
    ...laterContributions(c, p).map((x) => x.currency)
  ])
  used.delete(base)
  const rates = resolveRates(c, [...used], buying)
  if (rates.some(rateMissing)) return null
  const prep = prepare(c, rates)
  const m = savedMoney(prep, p)
  return {
    field: m.field,
    currency: own,
    now: m.now,
    base: r2(target === base ? m.now : m.now * prep.sell(target)),
    spent: m.spent
  }
}

/** Selling `from`, then buying `to` with the base money: never more of `to` than the money is worth. */
function convert(prep: Prepared, v: number, from: Currency, to: Currency): number {
  if (from === to) return v
  const base = from === prep.base ? v : v * prep.sell(from)
  return to === prep.base ? base : base / prep.buy(to)
}

/** A repayment's cost in the base currency: what was spent in it, or the debt's currency bought at the buying rate. */
function repaymentCost(prep: Prepared, r: PlanRepayment): number {
  if (r.spentCurrency === prep.base && r.spent) return r.spent
  return r.currency === prep.base ? r.amount : r.amount * prep.buy(r.currency)
}

/** Contributions recorded after «Уже відкладено» was stated (it already holds the earlier ones). */
export function laterContributions(
  ctx: PlanContext,
  p: Plan
): NonNullable<PlanContext['contributions']> {
  return (ctx.contributions ?? []).filter(
    (c) => c.planId === p.id && (p.savedAt == null || c.createdAt > p.savedAt)
  )
}

/** A payoff plan's debts' repayments recorded after «Уже відкладено» was stated: paid from it, as far as it goes. */
export function laterRepayments(ctx: PlanContext, p: Plan): PlanRepayment[] {
  if (p.kind !== 'payoff') return []
  const mine = p.debtIds ? new Set(p.debtIds) : null
  return (ctx.repayments ?? []).filter(
    (r) => (!mine || mine.has(r.debtId)) && (p.savedAt == null || r.createdAt > p.savedAt)
  )
}

export function savedMoney(prep: Prepared, p: Plan): SavedMoney {
  const { ctx, base } = prep
  const target = planCurrency(p, base)
  const own = p.savedCurrency ?? target
  const later = laterContributions(ctx, p)
  const inMonth = later.filter((c) => monthOf(c.at) === ctx.month)
  const sum = (to: Currency, list: typeof later): number =>
    list.reduce((a, c) => a + convert(prep, c.amount, c.currency, to), 0)
  if (p.kind === 'payoff') {
    const before = convert(prep, p.saved, own, base) + sum(base, later)
    const repaid = laterRepayments(ctx, p)
    const cost = (list: PlanRepayment[]): number =>
      list.reduce((a, r) => a + repaymentCost(prep, r), 0)
    const paid = cost(repaid)
    const paidNow = cost(repaid.filter((r) => monthOf(r.at) === ctx.month))
    const spent = r2(Math.min(before, paid))
    const now = Math.max(0, r2(before - paid))
    const field =
      spent <= CENT && !later.length ? p.saved : own === base ? now : r2(now / prep.sell(own))
    return {
      now,
      thisMonth: r2(sum(base, inMonth)),
      spent,
      // The earlier repayments took from it first.
      spentThisMonth: r2(Math.min(paidNow, Math.max(0, before - (paid - paidNow)))),
      field
    }
  }
  return {
    now: r2(convert(prep, p.saved, own, target) + sum(target, later)),
    thisMonth: r2(sum(target, inMonth)),
    spent: 0,
    spentThisMonth: 0,
    field: r2(p.saved + sum(own, later))
  }
}
