/** One plan in one month of the run. */

import { CENT, r2 } from '../debts'
import { ordered } from './debt-model'
import { solveExtra } from './extra'
import type { MonthRun, PlanState } from './state'
import { HORIZON_MAX, addTo, ceilUnit } from './util'

/** A payoff plan in one month of `run`: «Уже відкладено» first, then its extra, debt by debt in its order. */
export function payoffMonth(step: MonthRun, st: PlanState, available: number): void {
  const { prep, idx, month, current, ahead, pools, debts, dm, pay, extraPaid, claimed, planRows } =
    step
  const { toBase, toBaseBuy } = step
  const { ctx, base, buy } = prep
  const open = st.debtIds.map((id) => debts.get(id)!).filter((s) => !s.closed)
  if (!open.length) {
    st.reachedIdx = idx
    return
  }
  // «Уже відкладено»: money already set aside for these debts goes into them in the plan's first month, in its
  // order (a foreign debt bought at the buying rate). It is never part of the month's money: no plan can take it.
  // The current month: extra already paid on its debts beyond the required payments is this month's extra (sent)
  // — unless «Уже відкладено» paid it: that money was never the month's.
  if (idx === 0) {
    let sent = 0
    for (const s of open) {
      if (claimed.has(s.d.id)) continue
      claimed.add(s.d.id)
      const paid = dm.get(s.d.id)?.paidExtra ?? 0
      if (paid > CENT) sent += toBaseBuy(s.d.currency, paid)
    }
    st.spentNow = Math.max(0, r2(sent - st.saved.spentThisMonth))
  }
  let fromSaved = 0
  if (idx === st.startIdx && st.saved.now > CENT) {
    let left = st.saved.now
    for (const s of ordered(open, st.plan.debtOrder, ctx.now, toBase)) {
      const m = dm.get(s.d.id)
      if (!m) continue
      const want = r2(m.closeCost - (pay.get(s.d.id) ?? 0))
      const rate = s.d.currency === base ? 1 : buy(s.d.currency)
      const got = Math.min(want, Math.floor((left / rate) * 100) / 100)
      if (got <= CENT) continue
      pay.set(s.d.id, r2((pay.get(s.d.id) ?? 0) + got))
      extraPaid.set(s.d.id, r2((extraPaid.get(s.d.id) ?? 0) + got))
      if (s.d.currency !== base) addTo(pools.bought, s.d.currency, got)
      left = r2(left - got * rate)
      fromSaved = r2(fromSaved + got * rate)
      if (left <= CENT) break
    }
    st.savedUsed = fromSaved
  }
  let budget = available
  if (idx <= st.deadlineIdx) {
    const caps = ahead?.get(st.plan.id)
    const expected = caps?.[idx]
    // Recomputed when the month gives less than planned or differs from what the previous pass expected.
    if (
      st.extra === null ||
      st.planned > available + 1 ||
      (expected !== undefined && Math.abs(expected - available) > 1)
    )
      st.extra = solveExtra(
        prep,
        open,
        st.plan.debtOrder,
        month,
        idx,
        st.deadlineIdx,
        current,
        available,
        caps,
        // Already paid on top of the requirement this month (its «Уже відкладено», a plan above).
        (id) => Math.max(0, r2((pay.get(id) ?? 0) - (dm.get(id)?.required ?? 0))),
        idx === 0 ? st.spentNow : 0
      )
    st.asks[idx] = st.extra
    // What was already sent this month is part of this month's extra: only the rest is asked of the month.
    budget = Math.min(Math.max(0, st.extra - (idx === 0 ? st.spentNow : 0)), available)
    st.planned = budget
  }
  let spent = 0
  for (const s of ordered(open, st.plan.debtOrder, ctx.now, toBase)) {
    const m = dm.get(s.d.id)
    if (!m) continue
    const want = r2(m.closeCost - (pay.get(s.d.id) ?? 0))
    const { got, cost } = pools.take(s.d.currency, want, budget - spent)
    if (got > 0) {
      pay.set(s.d.id, r2((pay.get(s.d.id) ?? 0) + got))
      extraPaid.set(s.d.id, r2((extraPaid.get(s.d.id) ?? 0) + got))
    }
    spent += cost
    if (budget - spent <= CENT) break
  }
  if (st.firstAsk === null)
    st.firstAsk = st.extra !== null && Number.isFinite(st.extra) ? st.extra : r2(spent)
  if (st.firstGot === null) st.firstGot = r2(spent)
  planRows.push({
    id: st.plan.id,
    available,
    base: r2(spent),
    native: r2(spent),
    saved: fromSaved,
    done: idx === 0 ? st.spentNow : 0
  })
  st.allocNative[idx] = r2(spent)
  st.allocBase[idx] = r2(spent)
}

/** A save or cushion plan in one month of `run`: its even share, or more when later months can give less. */
export function saveMonth(step: MonthRun, st: PlanState, available: number): void {
  const { prep, idx, ahead, pools, planRows, fullMonth } = step
  const { base, buy } = prep
  if (st.target === null) {
    // N months of mandatory spending, counted on whole months from the plan's first month.
    st.target = ceilUnit((st.plan.cushionMonths ?? 0) * fullMonth)
  }
  const remaining = r2(st.target - st.saved.now - st.got)
  if (remaining <= CENT) {
    st.reachedIdx = idx
    return
  }
  // The current month is planned from where it started: what was put aside in it pays its share.
  const done = idx === 0 ? st.saved.thisMonth : 0
  const fromStart = r2(remaining + done)
  const left = st.deadlineIdx - idx + 1
  const even = left >= 1 ? ceilUnit(fromStart / left) : fromStart
  let ask = even
  const future = ahead?.get(st.plan.id)
  if (future && left > 1) {
    let later = 0
    for (let k = idx + 1; k <= Math.min(st.deadlineIdx, HORIZON_MAX - 1); k++)
      later += future[k] ?? 0
    const laterNative = st.currency === base ? later : later / buy(st.currency)
    ask = Math.max(ask, ceilUnit(fromStart - laterNative))
  }
  st.asks[idx] = Math.min(ask, fromStart)
  ask = Math.min(Math.max(0, st.asks[idx] - done), remaining)
  if (st.firstAsk === null) st.firstAsk = Math.min(even, fromStart)
  const { got, cost } = pools.take(st.currency, ask, Infinity)
  if (st.firstGot === null) st.firstGot = r2(got + done)
  st.got = r2(st.got + got)
  st.allocNative[idx] = got
  st.allocBase[idx] = cost
  planRows.push({ id: st.plan.id, available, base: cost, native: got, saved: 0, done })
  if (st.target - st.saved.now - st.got <= CENT) st.reachedIdx = idx
}
