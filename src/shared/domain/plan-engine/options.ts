/** «Що можна зробити»: options that make a plan fit. */

import { addMonths, latestDeadline, monthDiff, type Plan, type PlanContext } from '../plans'
import { setup, type Setup } from './forecast'
import { resultOf } from './plan-result'
import { savedMoney } from './saved'
import { problemOf, simulate, statusOf } from './solve'
import { SEARCH_STEPS, isMonthsCushion } from './util'

/* ───────────── Options of a plan that doesn't fit ───────────── */

export interface PlanOptions {
  /** The first deadline at which the same plan fits (checked by re-counting it); null — none within 20 years. */
  deadline: string | null
  /** The biggest amount that fits by the same deadline (save, cushion by sum); null — none above what is saved. */
  amount: number | null
  /** More income per month (base) that makes it fit, the plans above it served first; null — not even a lot more. */
  earnMore: number | null
  /** Cutting every not-essential regular payment alone makes it fit (re-counted); null — there are none. */
  cutsEnough: boolean | null
}

/** Does the plan fit with `patch` applied (and `extra` more income every month)? A full re-count, all plans included. */
function fitsWith(s: Setup, id: string, patch: Partial<Plan>, extra = 0): boolean {
  const plans = s.valid.map((p) => (p.id === id ? { ...p, ...patch } : p))
  const target = plans.find((p) => p.id === id)!
  if (problemOf(target, s.prep.ctx.month)) return false
  const sim = simulate(s.prep, plans, extra)
  const st = sim.states.find((x) => x.plan.id === id)!
  const status = statusOf(st, s.prep.ctx, sim.months)
  return status === 'fits' || status === 'done'
}

/**
 * What would make a plan fit, each option verified by re-counting the plan with it applied: only what gives «fits» is
 * offered. Costly (dozens of re-counts) — asked for the open plan only.
 */
export function planOptions(ctx: PlanContext, id: string): PlanOptions | null {
  const s = setup(ctx)
  const p = s.valid.find((x) => x.id === id)
  if (!p || s.missingRates.length || s.missingTerms.length) return null
  const saved = savedMoney(s.prep, p).now
  if (fitsWith(s, id, {})) return null
  const month = ctx.month
  const last = latestDeadline(month)
  // The first deadline that fits: halving between the next month after today's deadline and the horizon, then a few
  // months before the found one (fitting is almost, not strictly, monotone in the deadline).
  let deadline: string | null = null
  const from = p.deadline >= month ? addMonths(p.deadline, 1) : month
  const start = p.startMonth > from ? p.startMonth : from
  if (start <= last && fitsWith(s, id, { deadline: last })) {
    let lo = monthDiff(month, start) - 1
    let hi = monthDiff(month, last)
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (fitsWith(s, id, { deadline: addMonths(month, mid) })) hi = mid
      else lo = mid
    }
    for (let k = Math.max(monthDiff(month, start), hi - 3); k < hi; k++)
      if (fitsWith(s, id, { deadline: addMonths(month, k) })) {
        hi = k
        break
      }
    deadline = addMonths(month, hi)
  }
  // The biggest amount by the same deadline.
  let amount: number | null = null
  if (p.kind !== 'payoff' && !isMonthsCushion(p) && p.amount) {
    // The forecast's «achievable» is almost always the answer: checked, and one unit more checked to fail.
    const now = simulate(s.prep, s.valid, 0)
    const st = now.states.find((x) => x.plan.id === id)!
    const guess = Math.floor(resultOf(st, now, s.prep, s.valid, [], 0).achievable)
    let lo = Math.floor(saved)
    let hi = Math.ceil(p.amount)
    if (guess > lo && guess < hi && fitsWith(s, id, { amount: guess })) {
      lo = guess
      if (!fitsWith(s, id, { amount: guess + 1 })) hi = guess + 1
    } else if (guess > lo && guess < hi) hi = guess
    if (hi - lo > 1 || lo > Math.floor(saved)) {
      for (let i = 0; i < SEARCH_STEPS && hi - lo > 1; i++) {
        const mid = Math.floor((lo + hi) / 2)
        if (fitsWith(s, id, { amount: mid })) lo = mid
        else hi = mid
      }
      if (lo > Math.floor(saved) && fitsWith(s, id, { amount: lo })) amount = lo
    }
  }
  // More income per month.
  let earnMore: number | null = null
  if (p.deadline >= month) {
    let hi = 1000
    let ok = false
    for (let i = 0; i < 24 && hi <= 1e10; i++, hi *= 4)
      if (fitsWith(s, id, {}, hi)) {
        ok = true
        break
      }
    if (ok) {
      let lo = 0
      for (let i = 0; i < SEARCH_STEPS && hi - lo > 1; i++) {
        const mid = Math.floor((lo + hi) / 2)
        if (fitsWith(s, id, {}, mid)) hi = mid
        else lo = mid
      }
      earnMore = hi
    }
  }
  // Cutting the not-essential regular payments: does it alone make the plan fit?
  const cuttable = ctx.regularPayments.filter((x) => !x.essential)
  const cutsEnough = cuttable.length
    ? fitsWith(
        setup({ ...ctx, regularPayments: ctx.regularPayments.filter((x) => x.essential) }),
        id,
        {}
      )
    : null
  return { deadline, amount, earnMore, cutsEnough }
}
