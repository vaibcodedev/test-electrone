/** Searches over runs: the payoff extra, statuses, dips. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import {
  inHandOf,
  latestDeadline,
  TOO_FAR,
  planCurrency,
  planProblem,
  type Plan,
  type PlanContext
} from '../plans'
import { historyCurrencies } from './income'
import { handOutflows } from './prepare'
import type { ForecastMonth, PlanStatus } from './results'
import { run } from './run'
import { laterContributions, laterRepayments } from './saved'
import type { PlanState, Prepared, RunResult } from './state'
import { isMonthsCushion } from './util'

/* ───────────── The forecast ───────────── */

/** Every currency the forecast touches besides the base one, and those something may have to be bought in. */
export function usedCurrencies(
  ctx: PlanContext,
  plans: Plan[]
): { used: Currency[]; buying: Set<Currency> } {
  const buying = new Set<Currency>()
  for (const s of ctx.regularPayments) buying.add(s.currency)
  for (const l of ctx.livingLimits) buying.add(l.currency)
  for (const o of ctx.settings.otherSpending) if (o.amount > 0) buying.add(o.currency)
  for (const d of ctx.debts) buying.add(d.currency)
  for (const p of plans) if (p.kind !== 'payoff' && !isMonthsCushion(p)) buying.add(p.currency)
  const base = ctx.settings.baseCurrency
  for (const p of plans) {
    // A payoff plan's repayments taken from «Уже відкладено» are valued at what they cost.
    for (const r of laterRepayments(ctx, p))
      if (!(r.spentCurrency === base && r.spent)) buying.add(r.currency)
  }
  const used = new Set<Currency>(buying)
  for (const p of plans) {
    // Money put aside in another currency than the target's is sold for it: it needs the selling rate.
    const target = planCurrency(p, base)
    if (p.saved > 0) used.add(p.savedCurrency ?? target)
    for (const c of laterContributions(ctx, p)) used.add(c.currency)
  }
  for (const c of historyCurrencies(ctx)) used.add(c)
  for (const r of ctx.regularIncomes) if (r.active) used.add(r.currency)
  // Foreign money in hand may be sold for this month's needs: it needs the selling rate.
  for (const h of inHandOf(ctx.settings, ctx.month)) used.add(h.currency)
  // What left that money since (contributions, repayments beyond the required): its currency may have to be valued.
  if (inHandOf(ctx.settings, ctx.month).length)
    for (const o of handOutflows(ctx)) used.add(o.currency)
  used.delete(ctx.settings.baseCurrency)
  buying.delete(ctx.settings.baseCurrency)
  return { used: [...used], buying }
}

/** Runs twice: the second pass knows each plan's money in later months (see `run`). */
export function simulate(prep: Prepared, plans: Plan[], extraIncome: number): RunResult {
  const first = run(prep, plans, null, extraIncome)
  const ahead = new Map(first.states.map((s) => [s.plan.id, s.avail]))
  return run(prep, plans, ahead, extraIncome, dipsOf(first.months.map((m) => m.free)))
}

/** For each month: the deepest the money of the months after it goes below zero, summed from the next month on. */
function dipsOf(free: number[]): number[] {
  return free.map((_, idx) => {
    let sum = 0
    let low = 0
    for (let k = idx + 1; k < free.length; k++) {
      sum += free[k]
      if (sum < low) low = sum
    }
    return r2(-low)
  })
}

export function statusOf(st: PlanState, ctx: PlanContext, months: ForecastMonth[]): PlanStatus {
  if (st.kind === 'payoff' && !st.debtIds.length) return 'nothing'
  // Already put aside, whatever the deadline says.
  if (st.kind !== 'payoff' && st.target !== null && st.target - st.saved.now <= CENT) return 'done'
  if (st.reachedIdx !== null && st.reachedIdx <= st.deadlineIdx) {
    // Closed while a shortfall is still uncovered: paid with money that isn't there yet — on paper only.
    const short = st.kind === 'payoff' && (months[st.reachedIdx]?.owed ?? 0) > CENT
    if (!short) return 'fits'
  }
  return st.plan.deadline < ctx.month ? 'past' : 'short'
}

/** A plan's own contradictions, or a deadline beyond the forecast. */
export function problemOf(p: Plan, month: string): string | null {
  return planProblem(p) ?? (p.deadline > latestDeadline(month) ? TOO_FAR : null)
}
