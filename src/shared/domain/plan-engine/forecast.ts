/** The public forecast: setup, the passes, the month facts. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import { dueInMonth, regularIncomeExpected } from '../finance'
import { inHandOf, monthDiff, planCurrency, type Plan, type PlanContext } from '../plans'
import { livingSuggestions, otherSuggestions } from './income'
import { resultOf } from './plan-result'
import { prepare } from './prepare'
import { rateMissing, resolveRates, type ResolvedRate } from './rates'
import type { PlanForecast, PlanResult, PlanStatus } from './results'
import { planPot } from './saved'
import { problemOf, simulate, usedCurrencies } from './solve'
import type { Prepared } from './state'

export interface Setup {
  prep: Prepared
  rates: ResolvedRate[]
  missingRates: Currency[]
  missingTerms: { id: string; title: string }[]
  valid: Plan[]
}

/**
 * An installment with neither its payment nor the number of payments: its monthly payment is unknown. Neither «none»
 * nor «the whole balance now» would be honest, so nothing is counted until one of them is set.
 */
function termsMissing(ctx: PlanContext): { id: string; title: string }[] {
  return ctx.debts
    .filter((d) => d.kind === 'installment' && d.minPayment === null && d.paymentsLeft === null)
    .map((d) => ({ id: d.id, title: d.title }))
}

export function setup(ctx: PlanContext): Setup {
  const valid = ctx.plans.filter((p) => problemOf(p, ctx.month) === null)
  const { used, buying } = usedCurrencies(ctx, valid)
  const rates = resolveRates(ctx, used, buying)
  return {
    prep: prepare(ctx, rates),
    rates,
    missingRates: rates.filter(rateMissing).map((r) => r.currency),
    missingTerms: termsMissing(ctx),
    valid
  }
}

/**
 * The whole answer for every plan. Plans with their own problem are left out of the money and say so; without a rate
 * for a foreign currency in use nothing is counted (never 1:1). The options of a plan that doesn't fit — the expensive
 * part — are `planOptions`, asked for the open plan only.
 */
export function forecastPlans(ctx: PlanContext): PlanForecast {
  const { prep, rates, missingRates, missingTerms, valid } = setup(ctx)
  const out: PlanForecast = {
    base: prep.base,
    rates,
    missingRates,
    missingTerms,
    income: prep.income,
    regular: prep.monthlyRegular,
    living: { limits: ctx.livingLimits, suggestions: livingSuggestions(ctx) },
    other: {
      set: ctx.settings.otherSpending.filter((o) => o.amount > 0),
      suggestions: otherSuggestions(ctx)
    },
    inHand: inHandOf(ctx.settings, ctx.month),
    inHandLeft: prep.inHand,
    months: [],
    plans: [],
    deficit: null,
    growing: [],
    missedIncome: ctx.regularIncomes
      .filter(
        (r) =>
          regularIncomeExpected(r, ctx.month, false) &&
          !ctx.current.receivedRegular.includes(r.id) &&
          dueInMonth(ctx.month, r.day) < ctx.now
      )
      .map((r) => ({ id: r.id, title: r.title, amount: r.amount, currency: r.currency }))
  }
  const blank = (p: Plan, status: PlanStatus, problem: string | null): PlanResult => {
    const start = p.startMonth > ctx.month ? p.startMonth : ctx.month
    // What is put aside is counted whenever its own rates are there (the plan itself may still lack a rate or terms);
    // otherwise it is unknown — never the raw stored figure (a payoff plan's payments would not be taken from it).
    const pot = planPot(ctx, p)
    const saved = pot?.now ?? 0
    return {
      id: p.id,
      kind: p.kind,
      status,
      problem,
      currency: planCurrency(p, prep.base),
      start,
      deadline: p.deadline,
      months: Math.max(0, monthDiff(start, p.deadline) + 1),
      target: p.amount ?? 0,
      saved,
      savedCurrency: p.savedCurrency ?? planCurrency(p, prep.base),
      savedField: pot?.field ?? null,
      savedSpent: pot?.spent ?? 0,
      month: null,
      nextMonthly: null,
      savedUsed: 0,
      savedExcess: 0,
      need: Math.max(0, r2((p.amount ?? 0) - saved)),
      monthly: 0,
      firstMonth: 0,
      byDeadline: saved,
      shortfall: 0,
      reachedAt: null,
      achievable: saved,
      debts: [],
      breakdown: null,
      cuts: [],
      cutsTotal: 0,
      fx: []
    }
  }
  if (missingTerms.length || missingRates.length) {
    out.plans = ctx.plans.map((p) => {
      const problem = problemOf(p, ctx.month)
      return blank(
        p,
        problem ? 'invalid' : missingTerms.length ? 'needs-terms' : 'needs-rate',
        problem
      )
    })
    return out
  }
  const sim = simulate(prep, valid, 0)
  out.months = sim.months
  const neg = sim.months.find((m) => m.free < -CENT)
  out.deficit = neg ? { month: neg.month, amount: r2(-neg.free) } : null
  const yearOn = sim.balancesAt.get(Math.min(11, sim.months.length - 1))
  out.growing = ctx.debts
    .filter((d) => (yearOn?.get(d.id) ?? 0) > d.balance + CENT)
    .map((d) => ({ id: d.id, title: d.title }))
  const cuts = prep.monthlyRegular
    .filter((s) => !s.essential)
    .map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      currency: s.currency,
      monthly: r2(s.currency === prep.base ? s.monthly : s.monthly * prep.sell(s.currency))
    }))
    .sort((a, b) => b.monthly - a.monthly)
  const cutsTotal = r2(cuts.reduce((a, c) => a + c.monthly, 0))

  out.plans = ctx.plans.map((p) => {
    const problem = problemOf(p, ctx.month)
    if (problem) return blank(p, 'invalid', problem)
    const st = sim.states.find((s) => s.plan.id === p.id)!
    return resultOf(st, sim, prep, valid, cuts, cutsTotal)
  })
  return out
}
