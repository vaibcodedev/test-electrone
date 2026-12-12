/** The month-by-month run. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import { billingDayIn, type MoneyByCurrency } from '../finance'
import { addMonths, monthDiff, monthEnd, type Plan } from '../plans'
import { debtApply, debtMonth, newDebtState, type DebtMonth } from './debt-model'
import { payoffMonth, saveMonth } from './plan-steps'
import { Pools } from './pools'
import { eventsUntil } from './prepare'
import type { ForecastMonth, PlanEvent } from './results'
import { savedMoney } from './saved'
import type { MonthRun, PlanState, Prepared, RunResult } from './state'
import { HORIZON_MAX, MIN_MONTHS, addTo, isMonthsCushion } from './util'

/**
 * The months, plan by plan in priority order. `ahead` — each plan's money available in later months from a previous
 * pass: a plan takes now what the later months can't give (otherwise an even share would leave money unused in the
 * rich months and miss the target in the poor ones). `extraIncome` — added to every month (the «earn more» search).
 * A month whose mandatory spending is bigger than its income leaves a shortfall that the next months cover first:
 * no plan gets money that isn't there.
 */
export function run(
  prep: Prepared,
  plans: Plan[],
  ahead: Map<string, number[]> | null,
  extraIncome: number,
  /** For each month: the deepest shortfall later months will have (from the previous pass) — put aside first. */
  dips: number[] | null = null
): RunResult {
  const { ctx, base, sell, buy } = prep
  const toBase = (c: Currency, v: number): number => (c === base ? v : v * sell(c))
  const toBaseBuy = (c: Currency, v: number): number => (c === base ? v : v * buy(c))
  const debts = new Map(ctx.debts.map((d) => [d.id, newDebtState(d)]))
  const paidRegular = new Set(ctx.current.paidRegular)
  const states: PlanState[] = plans.map((p) => {
    const start = p.startMonth > ctx.month ? p.startMonth : ctx.month
    const debtIds =
      p.kind === 'payoff'
        ? (p.debtIds ?? ctx.debts.map((d) => d.id)).filter((id) => debts.has(id))
        : []
    const months = isMonthsCushion(p)
    return {
      plan: p,
      kind: p.kind,
      currency: p.kind === 'payoff' || months ? base : p.currency,
      start,
      startIdx: monthDiff(ctx.month, start),
      deadlineIdx: monthDiff(ctx.month, p.deadline),
      target: p.kind === 'payoff' ? null : months ? null : (p.amount ?? 0),
      got: 0,
      reachedIdx: null,
      debtIds,
      extra: null,
      planned: 0,
      savedUsed: 0,
      firstAsk: null,
      firstGot: null,
      avail: [],
      allocNative: [],
      allocBase: [],
      saved: savedMoney(prep, p),
      asks: [],
      spentNow: 0
    }
  })
  // Extra already paid this month on a debt belongs to the first payoff plan (by priority) that has the debt.
  const claimed = new Set<string>()
  // A year at least: the schedule of the debts is worth seeing even when every plan ends sooner.
  const lastIdx = Math.min(
    HORIZON_MAX - 1,
    Math.max(MIN_MONTHS - 1, eventsUntil(ctx), ...states.map((s) => s.deadlineIdx))
  )
  const months: ForecastMonth[] = []
  const balancesAt = new Map<number, Map<string, number>>()
  let carry = 0
  let reserve = 0

  for (let idx = 0; idx < HORIZON_MAX; idx++) {
    const month = addMonths(ctx.month, idx)
    const current = idx === 0
    // The current month counts only what is still ahead of it.
    const share = current ? prep.rest : 1
    const pools = new Pools(prep)
    const incomeBy: MoneyByCurrency = {}
    const inc = (c: Currency, v: number): void => {
      if (v <= 0) return
      pools.add(c, v)
      addTo(incomeBy, c, v)
    }
    for (const [c, v] of Object.entries(prep.income.other) as [Currency, number][])
      inc(c, r2(v * share))
    // This month: only what is still to come — received, or its day passed unmarked, it is not counted.
    for (const r of prep.regularIncome(month)) inc(r.currency, r.amount)
    if (extraIncome > 0) inc(base, r2(extraIncome * share))

    let regular = 0
    let living = 0
    let other = 0
    let debtSum = 0
    // A whole month of mandatory spending (the cushion of N months counts these, not what is left of today's month).
    let fullMonth = 0
    const out = (c: Currency, v: number): number => {
      pools.add(c, -v)
      return toBase(c, v)
    }
    for (const s of prep.monthlyRegular) {
      const raw = ctx.regularPayments.find((x) => x.id === s.id)
      if (raw?.startedAt && raw.startedAt > monthEnd(month)) continue
      // Part of a whole month's spending all the same: a cushion started this month is N months of it.
      fullMonth += toBase(s.currency, s.monthly)
      // A monthly one started after its day: its first payment is next month (as Фінанси and the calendar show it). A
      // yearly one is paid whole in its own month and in no other — never 1/12 a month: the money must be there then.
      if (raw && billingDayIn(raw, month) === null) continue
      if (current && paidRegular.has(s.id)) continue
      regular += out(s.currency, s.period === 'yearly' ? s.amount : s.monthly)
    }
    for (const l of ctx.livingLimits) {
      fullMonth += toBase(l.currency, l.amount)
      const spent = current
        ? ctx.current.livingSpent
            .filter((x) => x.category === l.category && x.currency === l.currency)
            .reduce((a, x) => a + x.amount, 0)
        : 0
      living += out(l.currency, Math.max(0, r2(l.amount - spent)))
    }
    for (const o of ctx.settings.otherSpending)
      if (o.amount > 0) {
        fullMonth += toBase(o.currency, o.amount)
        other += out(o.currency, r2(o.amount * share))
      }

    // Required debt payments are mandatory: they come before any plan.
    const dm = new Map<string, DebtMonth>()
    const pay = new Map<string, number>()
    const events: PlanEvent[] = []
    for (const s of debts.values()) {
      const m = debtMonth(s, month, current, prep.day)
      if (!m) continue
      dm.set(s.d.id, m)
      pay.set(s.d.id, m.required)
      debtSum += out(s.d.currency, m.required)
      fullMonth += toBase(
        s.d.currency,
        current ? Math.max(m.required, s.d.required ?? 0) : m.required
      )
      if (m.lump > 0)
        events.push({
          kind: 'lump',
          debtId: s.d.id,
          title: s.d.title,
          currency: s.d.currency,
          amount: m.lump
        })
      if (s.dueMonth === month)
        events.push({
          kind: 'due',
          debtId: s.d.id,
          title: s.d.title,
          currency: s.d.currency,
          amount: m.required
        })
    }
    const incomeBase = (Object.entries(incomeBy) as [Currency, number][]).reduce(
      (a, [c, v]) => a + toBase(c, v),
      0
    )
    // «Гроші на витрати до кінця місяця»: only when the month's own money falls short, only up to that — what is left
    // of it is never free money (a goal's money is its plan's «Уже відкладено»).
    let inHand = 0
    if (current && prep.inHand.length && pools.settledFree() < -CENT) {
      inHand = pools.settleWith(new Map(prep.inHand.map((h) => [h.currency, h.amount])))
      const over = Math.max(0, pools.value())
      if (over > CENT) inHand = r2(inHand - pools.discard(over))
    } else pools.settle()
    const flat = r2(incomeBase - regular - living - other - debtSum + inHand)
    const free = r2(pools.get(base) < 0 ? pools.get(base) : pools.value())
    const exchange = r2(Math.min(0, free - flat))
    // A shortfall is paid from what was put aside for it, the rest is carried on; earlier shortfalls are covered before
    // any plan, and so is what later months will lack — no plan is promised money a later month will need.
    let covered = 0
    let reserved = 0
    if (free < 0) {
      const use = Math.min(reserve, -free)
      reserve = r2(reserve - use)
      reserved = -use
      carry = r2(carry - free - use)
    } else {
      if (carry > CENT && free > CENT) {
        covered = pools.drawBase(Math.min(carry, free), null)
        carry = r2(carry - covered)
      }
      const want = (dips?.[idx] ?? 0) - reserve
      if (want > CENT) {
        reserved = pools.drawBase(Math.min(want, Math.max(0, pools.value())), null)
        reserve = r2(reserve + reserved)
      }
    }
    // The safety margin is a reserve, not a bill: it takes only what would go to the plans (after every shortfall, earlier
    // or known ahead), so it never makes or deepens one; the current month takes its share of the days left.
    const marginWant = r2(ctx.settings.margin * share)
    const margin =
      marginWant > CENT ? pools.drawBase(Math.min(marginWant, Math.max(0, pools.value())), null) : 0
    const planRows: ForecastMonth['plans'] = []
    const extraPaid = new Map<string, number>()

    const step: MonthRun = {
      prep,
      idx,
      month,
      current,
      ahead,
      pools,
      debts,
      dm,
      pay,
      extraPaid,
      claimed,
      planRows,
      fullMonth,
      toBase,
      toBaseBuy
    }

    for (const st of states) {
      if (idx < st.startIdx) continue
      // Recorded even once reached: the next pass reads what each month could give it.
      const available = Math.max(0, pools.value())
      st.avail[idx] = available
      if (st.reachedIdx !== null) continue
      if (st.kind === 'payoff') payoffMonth(step, st, available)
      else saveMonth(step, st, available)
    }

    for (const [id, m] of dm) {
      const s = debts.get(id)!
      // Next month it would have asked about this month's required payment again: that money is free from now on.
      if (debtApply(s, m, pay.get(id) ?? 0, idx))
        events.push({
          kind: 'closed',
          debtId: id,
          title: s.d.title,
          currency: s.d.currency,
          amount: m.required
        })
    }
    for (const st of states)
      if (
        st.kind === 'payoff' &&
        st.reachedIdx === null &&
        idx >= st.startIdx &&
        st.debtIds.every((id) => debts.get(id)!.closed)
      )
        st.reachedIdx = idx
    const snapshot = new Map([...debts.values()].map((s) => [s.d.id, s.b]))
    balancesAt.set(idx, snapshot)

    months.push({
      month,
      income: r2(incomeBase),
      regular: r2(regular),
      living: r2(living),
      other: r2(other),
      debts: r2(debtSum),
      inHand,
      exchange,
      free,
      covered: r2(covered),
      owed: r2(carry),
      reserve: r2(reserved),
      margin: r2(margin),
      plans: planRows,
      left: r2(Math.max(0, pools.value())),
      debtBalances: [...snapshot].map(([id, balance]) => ({ id, balance })),
      debtPayments: [...dm].map(([id, m]) => ({ id, required: m.required })),
      extraPaid: [...extraPaid].map(([id, amount]) => ({ id, amount })),
      events,
      bought: pools.bought,
      sold: pools.sold
    })

    const pending = states.some((s) => s.reachedIdx === null)
    if (idx >= lastIdx && !pending) break
  }
  return { months, states, debts, balancesAt }
}
