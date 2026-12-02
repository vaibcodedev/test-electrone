/** The payoff extra: the smallest constant monthly extra that closes the plan's debts by its deadline. */

import type { Currency } from '../crm'
import { addMonths, type DebtOrder } from '../plans'
import {
  cloneDebt,
  debtApply,
  debtMonth,
  ordered,
  type DebtMonth,
  type DebtState
} from './debt-model'
import type { Prepared } from './state'
import { SEARCH_STEPS, near } from './util'

/**
 * The smallest constant extra per month (whole base units, on top of the required payments) that closes every debt of
 * the plan by its deadline month, sending it in the plan's order — at most what each month can give (`now` this month,
 * `caps` later, from the previous pass; no caps — unlimited). Infinity — even everything available doesn't close them:
 * the plan takes all it can. Bounded: paying everything at once always closes them when nothing caps it.
 */
export function solveExtra(
  prep: Prepared,
  open: DebtState[],
  order: DebtOrder,
  month: string,
  idx: number,
  deadlineIdx: number,
  current: boolean,
  now: number,
  caps: number[] | undefined,
  /** Extra already paid on a debt this month (debt currency), outside this plan's monthly extra. */
  paidNow: (id: string) => number,
  /**
   * Of this month's extra, what was already sent before today (base): the balances already show it, so this month only
   * the rest of the extra is left to send.
   */
  sentNow = 0
): number {
  const { base, buy } = prep
  const toBaseBuy = (c: Currency, v: number): number => (c === base ? v : v * buy(c))
  const capOf = (k: number): number => (k === idx ? now : (caps?.[k] ?? Infinity))
  const closes = (extra: number): boolean => {
    const sim = open.map(cloneDebt)
    for (let k = idx; k <= deadlineIdx; k++) {
      const m = addMonths(month, k - idx)
      const charges = new Map<DebtState, DebtMonth>()
      for (const s of sim) {
        const c = debtMonth(s, m, current && k === idx, prep.day)
        if (c) charges.set(s, c)
      }
      if (!charges.size) return true
      let budget = Math.min(k === idx ? Math.max(0, extra - sentNow) : extra, capOf(k))
      for (const s of ordered([...charges.keys()], order, prep.ctx.now, toBaseBuy)) {
        const c = charges.get(s)!
        const rate = s.d.currency === base ? 1 : buy(s.d.currency)
        const already = k === idx ? paidNow(s.d.id) : 0
        const give = Math.max(0, Math.min(c.closeCost - c.required - already, budget / rate))
        budget -= give * rate
        debtApply(s, c, c.required + already + give, k)
      }
      if (sim.every((s) => s.closed)) return true
    }
    return sim.every((s) => s.closed)
  }
  let hi = 0
  for (const s of open) {
    const c = debtMonth(s, month, current, prep.day)
    if (c) hi += toBaseBuy(s.d.currency, c.closeCost)
  }
  hi = Math.ceil(hi + sentNow) + 1
  if (!Number.isFinite(hi) || !closes(hi)) return Infinity
  if (closes(0)) return 0
  let lo = 0
  for (let i = 0; i < SEARCH_STEPS && !near(lo, hi); i++) {
    const mid = Math.floor((lo + hi) / 2)
    if (closes(mid)) hi = mid
    else lo = mid
  }
  return hi
}
