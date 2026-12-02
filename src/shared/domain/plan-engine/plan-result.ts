/** One plan's result from a run, with the facts of the current month. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import { addMonths, planCurrency, type Plan } from '../plans'
import type { PlanBreakdown, PlanDebtResult, PlanResult, PlanStatus } from './results'
import { statusOf } from './solve'
import type { PlanState, Prepared, RunResult } from './state'

/**
 * The current month against the plan, while the plan runs in it (see the header): its share from the month's start,
 * what was already put aside (paid) in it, what the rest of the month still gives, and what is missing after both.
 */
function monthFact(
  st: PlanState,
  sim: RunResult,
  prep: Prepared,
  status: PlanStatus
): PlanResult['month'] {
  if (st.startIdx !== 0 || st.deadlineIdx < 0 || status === 'done' || status === 'nothing')
    return null
  const row = sim.months[0]
  const ask = st.asks[0]
  if (!row || ask === undefined || !Number.isFinite(ask)) return null
  const month = prep.ctx.month
  const gap = (plan: number, done: number, rest: number): number => {
    const v = r2(plan - done - rest)
    return v >= 1 ? v : 0
  }
  if (st.kind !== 'payoff') {
    const done = st.saved.thisMonth
    const rest = st.allocNative[0] ?? 0
    return { month, plan: ask, done, rest, behind: gap(ask, done, rest) }
  }
  const { base } = prep
  const toBaseBuy = (c: Currency, v: number): number => (c === base ? v : v * prep.buy(c))
  let paid = 0
  let due = 0
  for (const id of st.debtIds) {
    const d = prep.ctx.debts.find((x) => x.id === id)
    if (!d) continue
    paid += toBaseBuy(d.currency, d.paidThisMonth)
    due += toBaseBuy(d.currency, row.debtPayments.find((x) => x.id === id)?.required ?? 0)
  }
  // Required payments (paid and still due), «Уже відкладено» going in now and the extra; of the extra, what was sent
  // already is inside `paid`.
  const plan = r2(paid - st.spentNow + due + st.savedUsed + ask)
  const done = r2(paid)
  const rest = r2(due + st.savedUsed + (st.allocBase[0] ?? 0))
  return { month, plan, done, rest, behind: gap(plan, done, rest) }
}

export function resultOf(
  st: PlanState,
  sim: RunResult,
  prep: Prepared,
  plans: Plan[],
  cuts: PlanResult['cuts'],
  cutsTotal: number
): PlanResult {
  const { ctx, base } = prep
  const p = st.plan
  const status = statusOf(st, ctx, sim.months)
  const months = Math.max(0, st.deadlineIdx - st.startIdx + 1)
  const toBaseBuy = (c: Currency, v: number): number => (c === base ? v : v * prep.buy(c))
  const lastIdx = Math.min(st.deadlineIdx, sim.months.length - 1)
  let target: number
  let need: number
  let byDeadline: number
  let achievable: number
  const debts: PlanDebtResult[] = []
  if (st.kind === 'payoff') {
    const balances = lastIdx >= 0 ? sim.balancesAt.get(lastIdx) : undefined
    for (const id of st.debtIds) {
      const d = ctx.debts.find((x) => x.id === id)!
      const s = sim.debts.get(id)!
      debts.push({
        id,
        title: d.title,
        currency: d.currency,
        balance: d.balance,
        closesAt: s.closedIdx !== null ? addMonths(ctx.month, s.closedIdx) : null,
        leftAtDeadline: st.deadlineIdx < 0 ? d.balance : r2(balances?.get(id) ?? d.balance)
      })
    }
    target = r2(debts.reduce((a, d) => a + toBaseBuy(d.currency, d.balance), 0))
    need = target
    const left = r2(debts.reduce((a, d) => a + toBaseBuy(d.currency, d.leftAtDeadline), 0))
    byDeadline = r2(target - left)
    achievable = byDeadline
  } else {
    target = st.target ?? 0
    need = Math.max(0, r2(target - st.saved.now))
    let put = 0
    let avail = 0
    for (let k = st.startIdx; k <= lastIdx; k++) {
      put += st.allocNative[k] ?? 0
      avail += st.avail[k] ?? 0
    }
    byDeadline = r2(st.saved.now + put)
    const availNative = st.currency === base ? avail : avail / prep.buy(st.currency)
    achievable = r2(Math.min(target, st.saved.now + Math.max(put, availNative)))
  }
  const month = monthFact(st, sim, prep, status)
  const shortfall =
    status === 'short' || status === 'past' ? Math.max(0, r2(target - byDeadline)) : 0
  const firstRow = sim.months[st.startIdx]
  let breakdown: PlanBreakdown | null = null
  if (firstRow) {
    const order = plans.findIndex((x) => x.id === p.id)
    const higherIds = new Set(plans.slice(0, order).map((x) => x.id))
    const higher = r2(
      firstRow.plans.filter((r) => higherIds.has(r.id)).reduce((a, r) => a + r.base, 0)
    )
    const own = firstRow.plans.find((r) => r.id === p.id)
    breakdown = {
      month: firstRow.month,
      income: firstRow.income,
      regular: firstRow.regular,
      living: firstRow.living,
      other: firstRow.other,
      debts: firstRow.debts,
      inHand: firstRow.inHand,
      exchange: firstRow.exchange,
      free: firstRow.free,
      covered: firstRow.covered,
      reserve: Math.max(0, firstRow.reserve),
      margin: firstRow.margin,
      higher,
      available:
        own?.available ??
        Math.max(
          0,
          r2(
            firstRow.free -
              firstRow.covered -
              Math.max(0, firstRow.reserve) -
              firstRow.margin -
              higher
          )
        )
    }
  }
  const nets = new Map<Currency, number>()
  for (let k = 0; k <= Math.min(Math.max(st.deadlineIdx, 0), sim.months.length - 1); k++) {
    const m = sim.months[k]
    for (const [c, v] of Object.entries(m.bought) as [Currency, number][])
      nets.set(c, (nets.get(c) ?? 0) + v)
    for (const [c, v] of Object.entries(m.sold) as [Currency, number][])
      nets.set(c, (nets.get(c) ?? 0) - v)
  }
  const fx: PlanResult['fx'] = []
  for (const [c, v] of nets) if (Math.abs(v) > CENT) fx.push({ currency: c, net: r2(v) })
  const late = status === 'short' || status === 'past'
  return {
    id: p.id,
    kind: p.kind,
    status,
    problem: null,
    currency: st.currency,
    start: st.start,
    deadline: p.deadline,
    months,
    target,
    saved: st.saved.now,
    savedCurrency: p.savedCurrency ?? planCurrency(p, base),
    savedField: st.saved.field,
    savedSpent: st.saved.spent,
    month,
    nextMonthly: st.deadlineIdx >= 1 && Number.isFinite(st.asks[1] ?? NaN) ? st.asks[1] : null,
    savedUsed: st.kind === 'payoff' ? st.savedUsed : 0,
    savedExcess: st.kind === 'payoff' ? Math.max(0, r2(st.saved.now - st.savedUsed)) : 0,
    need,
    monthly: st.firstAsk ?? 0,
    firstMonth: st.firstGot ?? 0,
    byDeadline,
    shortfall,
    // Reached «on paper» by the deadline yet short (mandatory payments bigger than income): no such month.
    reachedAt:
      st.reachedIdx !== null && !(status === 'short' && st.reachedIdx <= st.deadlineIdx)
        ? addMonths(ctx.month, st.reachedIdx)
        : null,
    achievable,
    debts,
    breakdown,
    cuts: late ? cuts : [],
    cutsTotal: late ? cutsTotal : 0,
    fx
  }
}
