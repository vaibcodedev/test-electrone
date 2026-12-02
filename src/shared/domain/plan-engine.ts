/**
 * Фінплани engine: a pure month-by-month cash model shared by main and the renderer. The code computes every number;
 * nothing here is guessed by AI. All results are approximate («≈»): banks count interest daily, rates move.
 *
 * One month (starting with the current one):
 *   income   = regular incomes as they are + the forecast of the rest (median of 6 full months / last month / own sum);
 *   − regular payments (yearly ones as 1/12 every month: the money is put aside, so the billing month never runs short)
 *   − living limits − other monthly spending (set by the person) − required debt payments
 *   (+ this month only: «Гроші на витрати до кінця місяця», up to what the month is short of — never more)
 *   = free money. Every currency is its own pool first: income in a currency covers what is due in the same currency
 *   without conversion; a shortfall in a foreign currency is bought with the base one (buying rate), a shortfall in the
 *   base one is covered by selling foreign surplus (selling rate).
 * Free money first covers earlier months' shortfall and puts aside for a known later one; then the safety margin takes
 * its part (a reserve, not a bill: it never makes or deepens a shortfall), and the rest goes to the plans by priority:
 * each takes its even share (what is left ÷ months left), the money one plan took is never offered to the next. A payoff
 * plan's «Уже відкладено» goes into its debts in its first month, outside the month's money; then it sends a constant
 * extra on top of the minimum payments, debt by debt in the chosen order; a closed debt stops needing its minimum, which
 * frees money in the months after.
 *
 * Fact against plan (stage 4). An answer is never stored, so what a plan «asked» in a past month is unknown and is not
 * reconstructed: past months show only what was recorded — «Відкласти» (contributions) and repayments in Борги. The
 * plan exists for the current month and ahead, counted from today's facts:
 *  - «Уже відкладено» is a statement as of `savedAt`: contributions recorded after it add to it; for a payoff plan the
 *    repayments of its debts recorded after it are taken from it (the money went into the debts, whichever page recorded
 *    it — a payment from other money is counted as from it until the person states the field again: never optimistic).
 *    It keeps its own currency and is converted at the rates (selling it, then buying the target's currency).
 *  - The current month is planned from where it started: its share is counted on what was put aside before it, and what
 *    was already put aside (or paid on the plan's debts beyond the required payments) in it pays that share — it is
 *    never asked again, and it never was part of the month's money (only what is still ahead is), so no other plan can
 *    take it. Behind = the share still missing after what was put aside and what the rest of the month can give; the
 *    later months then ask more (the new monthly), or the plan doesn't fit and the options offer a new deadline.
 *  - An installment with neither a payment nor a number of payments has no known monthly payment: nothing is counted
 *    until one of them is set (like a missing rate) — guessing either way could be optimistic.
 */
import type { Currency } from './crm'
import { CENT, r2 } from './debts'
import {
  monthlyRate,
  paymentsLeftAt,
  requiredPayment,
  scheduleStart,
  type DebtTerms
} from './debt-estimates'
import {
  dueInMonth,
  regularIncomeExpected,
  type ExpenseCategory,
  type MoneyByCurrency
} from './finance'
import {
  addMonths,
  HISTORY_MIN,
  inHandOf,
  latestDeadline,
  monthDiff,
  PLAN_HORIZON,
  TOO_FAR,
  monthEnd,
  monthOf,
  planCurrency,
  planProblem,
  type DebtOrder,
  type IncomeMode,
  type Plan,
  type PlanContext,
  type PlanDebt,
  type PlanKind,
  type PlanRepayment
} from './plans'

/** Months simulated at most (20 years): past it a plan «doesn't close» with these numbers. */
export const HORIZON_MAX = PLAN_HORIZON
/** Months simulated at least. */
const MIN_MONTHS = 12
/** Iterations of a halving search: enough for any sum up to 10^9 in whole units. */
const SEARCH_STEPS = 40
/** A balance can't grow past this (a debt whose payment never covers its interest). */
const BALANCE_CAP = 1e15

const ceil2 = (n: number): number => Math.ceil(n * 100 - 1e-6) / 100
/** A monthly share rounded up to whole units: 200 000 over 8 months → 25 000. */
const ceilUnit = (n: number): number => Math.ceil(n - 1e-6)

function addTo(map: MoneyByCurrency, c: Currency, v: number): void {
  map[c] = r2((map[c] ?? 0) + v)
}

function median(values: number[]): number {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return r2(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2)
}

/* ───────────── Rates ───────────── */

export interface ResolvedRate {
  currency: Currency
  sell: number | null
  buy: number | null
  /** set — entered by the person; withdrawal — the latest withdrawal into the base currency. */
  sellFrom: 'set' | 'withdrawal' | null
  withdrawalAt: number | null
  /** Something in this currency may have to be bought (a debt, a payment, a limit, a plan): the buying rate is a must. */
  needsBuy: boolean
}

/**
 * Rates of every foreign currency in use. The selling one may come from the latest withdrawal; the buying one only from
 * the person — taking the selling rate for it would make foreign debts look cheaper than they are.
 */
function resolveRates(ctx: PlanContext, used: Currency[], buying: Set<Currency>): ResolvedRate[] {
  const base = ctx.settings.baseCurrency
  return used
    .filter((c) => c !== base)
    .map((c) => {
      const set = ctx.settings.rates.find((r) => r.currency === c)
      const last = ctx.lastRates.find((r) => r.currency === c)
      const sell = set?.sell ?? last?.rate ?? null
      const sellFrom = set?.sell ? 'set' : last ? 'withdrawal' : null
      const needsBuy = buying.has(c)
      return {
        currency: c,
        sell,
        buy: set?.buy ?? null,
        sellFrom,
        withdrawalAt: sellFrom === 'withdrawal' ? (last?.at ?? null) : null,
        needsBuy
      }
    })
}

const rateMissing = (r: ResolvedRate): boolean => r.sell === null || (r.needsBuy && r.buy === null)

/* ───────────── Income forecast ───────────── */

export interface IncomeForecast {
  /** What the person chose. */
  mode: IncomeMode
  /** What is used: own sum while there are fewer than 3 full months of history. */
  used: IncomeMode
  /** Full months of history behind the median (0–6). */
  historyMonths: number
  /** Each full month: contract income after the average withdrawal fee + one-off income. */
  months: { month: string; amounts: MoneyByCurrency; total: number }[]
  fees: { currency: Currency; share: number }[]
  /** The non-regular income per month that the plan counts on. */
  other: MoneyByCurrency
  /** Own mode without a sum: nothing is counted besides regular incomes. */
  ownMissing: boolean
  regular: { id: string; title: string; amount: number; currency: Currency }[]
}

/** Currencies of the income history the forecast would use (each needs its selling rate). */
function historyCurrencies(ctx: PlanContext): Currency[] {
  if (ctx.incomeHistory.length < HISTORY_MIN || ctx.settings.incomeMode === 'own') return []
  return [
    ...new Set(
      ctx.incomeHistory.flatMap(
        (h) => [...Object.keys(h.contracts), ...Object.keys(h.oneOff)] as Currency[]
      )
    )
  ]
}

/**
 * The income besides regular ones. Median: of the monthly TOTALS in the base currency (a month with dollars and a
 * month with hryvnias are both «a month»); its currency split is the median month's own (two middle months —
 * their average), so the sum of the split is the median and no money is counted twice. `sell` — selling rates.
 */
export function forecastIncome(
  ctx: PlanContext,
  sell: (c: Currency) => number = () => 1
): IncomeForecast {
  const s = ctx.settings
  const base = s.baseCurrency
  const fee = (c: Currency): number =>
    Math.min(1, Math.max(0, ctx.withdrawalFees.find((f) => f.currency === c)?.share ?? 0))
  const months = ctx.incomeHistory.map((h) => {
    const amounts: MoneyByCurrency = {}
    for (const [c, v] of Object.entries(h.contracts) as [Currency, number][])
      addTo(amounts, c, v * (1 - fee(c)))
    for (const [c, v] of Object.entries(h.oneOff) as [Currency, number][]) addTo(amounts, c, v)
    const total = r2(
      (Object.entries(amounts) as [Currency, number][]).reduce(
        (a, [c, v]) => a + (c === base ? v : v * sell(c)),
        0
      )
    )
    return { month: h.month, amounts, total }
  })
  const enough = months.length >= HISTORY_MIN
  const used: IncomeMode = enough ? s.incomeMode : 'own'
  const other: MoneyByCurrency = {}
  const keep = (amounts: MoneyByCurrency, k = 1): void => {
    for (const [c, v] of Object.entries(amounts) as [Currency, number][])
      if (v > 0) addTo(other, c, v * k)
  }
  if (used === 'own') {
    if (s.incomeOwn) other[base] = r2(s.incomeOwn)
  } else if (used === 'last') {
    keep(months[months.length - 1].amounts)
  } else {
    const sorted = [...months].sort((a, b) => a.total - b.total)
    const mid = Math.floor(sorted.length / 2)
    if (sorted.length % 2) keep(sorted[mid].amounts)
    else {
      keep(sorted[mid - 1].amounts, 0.5)
      keep(sorted[mid].amounts, 0.5)
    }
  }
  const usedFees = [
    ...new Set(ctx.incomeHistory.flatMap((h) => Object.keys(h.contracts) as Currency[]))
  ]
    .map((c) => ({ currency: c, share: fee(c) }))
    .filter((f) => f.share > 0)
  return {
    mode: s.incomeMode,
    used,
    historyMonths: months.length,
    months,
    fees: usedFees,
    other,
    ownMissing: used === 'own' && !s.incomeOwn,
    regular: ctx.regularIncomes
      .filter((r) => r.active)
      .map((r) => ({ id: r.id, title: r.title, amount: r.amount, currency: r.currency }))
  }
}
/* ───────────── Suggestions from history ───────────── */

export interface LivingSuggestion {
  limitId: string
  category: ExpenseCategory
  currency: Currency
  limit: number
  /** The typical month (median of the last 3 full months). */
  typical: number
  /** A rounded figure to offer as the new limit. */
  suggested: number
  months: { month: string; amount: number }[]
}

/** A round figure: hundreds from 1 000, tens below. */
const roundNice = (n: number): number =>
  n >= 1000 ? Math.round(n / 100) * 100 : Math.max(0, Math.round(n / 10) * 10)

/**
 * Limits that 3 full months of records keep missing the same way (all above or all below, by 10% or more): a figure to
 * offer. Never applied by itself. No records at all says nothing (purchases may simply not be written down).
 */
export function livingSuggestions(ctx: PlanContext): LivingSuggestion[] {
  const hist = ctx.livingHistory.slice(-3)
  if (hist.length < 3) return []
  return ctx.livingLimits.flatMap((l) => {
    const months = hist.map((h) => ({
      month: h.month,
      amount: r2(
        h.spent
          .filter((s) => s.category === l.category && s.currency === l.currency)
          .reduce((a, s) => a + s.amount, 0)
      )
    }))
    const values = months.map((m) => m.amount)
    const typical = median(values)
    if (typical <= 0) return []
    const above = values.every((v) => v > l.amount)
    const below = values.every((v) => v < l.amount)
    if (!above && !below) return []
    if (Math.abs(typical - l.amount) < Math.max(l.amount * 0.1, 1)) return []
    const suggested = roundNice(typical)
    if (suggested === l.amount) return []
    return [
      {
        limitId: l.id,
        category: l.category,
        currency: l.currency,
        limit: l.amount,
        typical,
        suggested,
        months
      }
    ]
  })
}

export interface OtherSuggestion {
  currency: Currency
  /** Median month of spending outside regular payments, limits and debts. */
  typical: number
  suggested: number
  months: { month: string; amount: number }[]
  /** Where it goes: average per month by category, the biggest first. */
  categories: { category: ExpenseCategory; average: number }[]
}

/** «Інші витрати» from history: needs 3 full months; per currency, never mixed. */
export function otherSuggestions(ctx: PlanContext): OtherSuggestion[] {
  const hist = ctx.otherHistory
  if (hist.length < HISTORY_MIN) return []
  const currencies = new Set(hist.flatMap((h) => h.spent.map((s) => s.currency)))
  return [...currencies].flatMap((c) => {
    const months = hist.map((h) => ({
      month: h.month,
      amount: r2(h.spent.filter((s) => s.currency === c).reduce((a, s) => a + s.amount, 0))
    }))
    const typical = median(months.map((m) => m.amount))
    if (typical <= 0) return []
    const byCat = new Map<ExpenseCategory, number>()
    for (const h of hist)
      for (const s of h.spent)
        if (s.currency === c) byCat.set(s.category, (byCat.get(s.category) ?? 0) + s.amount)
    const categories = [...byCat.entries()]
      .map(([category, sum]) => ({ category, average: r2(sum / hist.length) }))
      .filter((x) => x.average > 0)
      .sort((a, b) => b.average - a.average)
      .slice(0, 4)
    return [{ currency: c, typical, suggested: roundNice(typical), months, categories }]
  })
}

/* ───────────── Debts month by month ───────────── */

interface DebtState {
  d: PlanDebt
  b: number
  deferred: number
  closed: boolean
  closedIdx: number | null
  dueMonth: string | null
}

interface DebtMonth {
  interest: number
  lump: number
  due: number
  /** What closes it this month: the balance with interest, plus commissions still due on an early-closed installment. */
  closeCost: number
  required: number
  deferredNext: number
  /** Current month: paid for it beyond its whole required payment (debt currency) — extra already sent this month. */
  paidExtra: number
}

function newDebtState(d: PlanDebt): DebtState {
  return {
    d,
    b: r2(d.balance),
    deferred: 0,
    closed: d.balance <= CENT,
    closedIdx: null,
    dueMonth: d.dueAt !== null ? monthOf(d.dueAt) : null
  }
}

const cloneDebt = (s: DebtState): DebtState => ({ ...s })

/**
 * The month's charges and its required payment. Mirrors `payoff` (debt-estimates): interest on the balance (a yearly
 * rate ÷ 12), a card's interest deferred while the payment day is inside the grace period and charged at once after
 * it, an installment's commission while scheduled payments remain. Required: the card or loan minimum, the installment
 * payment; a debt with a due date and no monthly payment is put aside in equal parts up to its due month; from the due
 * month on (and after an installment's schedule is over) the whole rest is required.
 */
function debtMonth(s: DebtState, month: string, current: boolean, day: number): DebtMonth | null {
  if (s.closed || s.b <= CENT) return null
  const t = s.d
  const at = dueInMonth(month, t.payDay ?? day)
  const rate = monthlyRate(t)
  // This month's payment already made: its interest and commission were in it, the balance is what is left after it.
  const paidNow =
    current && t.required !== null && t.paidThisMonth > CENT && t.paidThisMonth >= t.required - CENT
  let interest = rate > 0 && !paidNow ? r2(s.b * rate) : 0
  let lump = 0
  let deferred = s.deferred
  const grace = t.kind === 'card' ? t.graceUntil : null
  if (grace !== null && at <= grace) {
    deferred = r2(deferred + interest)
    interest = 0
  } else if (deferred > 0) {
    lump = deferred
    interest = r2(interest + deferred)
    deferred = 0
  }
  const installment = t.kind === 'installment'
  const fee = installment ? (t.monthlyFee ?? 0) : 0
  const left = installment ? paymentsLeftAt(t, at) : null
  const feeNow = fee > 0 && !paidNow && (t.feeStopsEarly || left === null || left > 0) ? fee : 0
  const due = r2(s.b + interest + feeNow)
  const rest =
    installment && !t.feeStopsEarly && fee > 0 && left !== null ? fee * Math.max(0, left - 1) : 0
  const closeCost = r2(due + rest)
  let required: number
  let paidExtra = 0
  if (s.dueMonth !== null && month >= s.dueMonth) {
    // Its due month (this one included) or later: the whole rest, whatever the minimum.
    required = closeCost
  } else if (current && t.required !== null) {
    required = Math.max(0, r2(t.required - t.paidThisMonth))
    paidExtra = Math.max(0, r2(t.paidThisMonth - t.required))
  } else if (current && s.dueMonth !== null && t.kind !== 'installment') {
    // Put aside in equal parts up to its due month: this month's part is counted on the balance the month started from,
    // so a payment already made in it pays the part instead of shrinking it.
    const share = ceil2((due + t.paidThisMonth) / (monthDiff(month, s.dueMonth) + 1))
    required = Math.max(0, r2(share - t.paidThisMonth))
    paidExtra = Math.max(0, r2(t.paidThisMonth - share))
  } else {
    let req = requiredPayment({ ...termsOnly(t), balance: s.b }, at)
    if (s.dueMonth !== null) {
      if (month >= s.dueMonth) req = closeCost
      else if (req === null) req = ceil2(due / (monthDiff(month, s.dueMonth) + 1))
    }
    if (installment && req === null) req = closeCost
    required = req ?? 0
  }
  return {
    interest,
    lump,
    due,
    closeCost,
    required: r2(Math.min(required, closeCost)),
    deferredNext: deferred,
    paidExtra: current ? paidExtra : 0
  }
}

function termsOnly(d: PlanDebt): DebtTerms {
  return {
    kind: d.kind,
    balance: d.balance,
    rate: d.rate,
    ratePeriod: d.ratePeriod,
    minPayment: d.minPayment,
    minPercent: d.minPercent,
    payDay: d.payDay,
    graceUntil: d.graceUntil,
    paymentsLeft: d.paymentsLeft,
    monthlyFee: d.monthlyFee,
    feeStopsEarly: d.feeStopsEarly,
    startAt: d.startAt,
    startPaid: d.startPaid
  }
}

/** Pays the month: covering what is due closes the debt (commissions still scheduled go with an early close, ≈). */
function debtApply(s: DebtState, m: DebtMonth, pay: number, idx: number): boolean {
  s.deferred = m.deferredNext
  if (pay >= m.due - CENT) {
    s.b = 0
    s.closed = true
    s.closedIdx = idx
    return true
  }
  s.b = Math.min(BALANCE_CAP, r2(m.due - pay))
  return false
}

/** The date a debt «wants» to be closed by: its due date, or a card's grace end while it is ahead. */
function deadlineKey(d: PlanDebt, now: number): number {
  const keys = [
    d.dueAt,
    d.kind === 'card' && d.graceUntil !== null && d.graceUntil >= now ? d.graceUntil : null
  ]
  return Math.min(...keys.map((k) => k ?? Infinity))
}

/** Effective monthly cost of a debt, %: its rate, or an installment's commission when paying early stops it. */
function costRate(d: PlanDebt, balance: number): number {
  const fee =
    d.kind === 'installment' && d.feeStopsEarly && d.monthlyFee && balance > 0
      ? d.monthlyFee / balance
      : 0
  return monthlyRate(d) + fee
}

/** Debts in the order extra money goes to them (stable: equal keys keep the list order). */
function ordered(
  states: DebtState[],
  order: DebtOrder,
  now: number,
  toBase: (c: Currency, v: number) => number
): DebtState[] {
  const byDeadline = (a: DebtState, b: DebtState): number =>
    deadlineKey(a.d, now) - deadlineKey(b.d, now)
  const byRate = (a: DebtState, b: DebtState): number => costRate(b.d, b.b) - costRate(a.d, a.b)
  const byBalance = (a: DebtState, b: DebtState): number =>
    toBase(a.d.currency, a.b) - toBase(b.d.currency, b.b)
  const chain = {
    deadline: [byDeadline, byRate, byBalance],
    rate: [byRate, byDeadline, byBalance],
    balance: [byBalance, byRate, byDeadline]
  }[order]
  return states
    .map((s, i) => ({ s, i }))
    .sort((a, b) => {
      for (const f of chain) {
        const v = f(a.s, b.s)
        if (v !== 0 && !Number.isNaN(v)) return v
      }
      return a.i - b.i
    })
    .map((x) => x.s)
}

/* ───────────── Results ───────────── */

export type PlanStatus =
  /** Reaches the target by the deadline. */
  | 'fits'
  /** Doesn't: options say what would. */
  | 'short'
  /** The deadline is already behind and the target isn't reached. */
  | 'past'
  /** Already reached (saved ≥ target). */
  | 'done'
  /** Payoff with no open debt to pay. */
  | 'nothing'
  /** The plan's own fields contradict each other (`planProblem`). */
  | 'invalid'
  /** A foreign currency has no rate: nothing is computed until it is set. */
  | 'needs-rate'
  /** An installment has neither a payment nor a number of payments: nothing is computed until one is set. */
  | 'needs-terms'

export interface PlanEvent {
  /** closed — paid off (frees its monthly payment); due — its due month; lump — a card's grace interest charged. */
  kind: 'closed' | 'due' | 'lump'
  debtId: string
  title: string
  currency: Currency
  /** closed: the monthly payment it no longer needs; due: what is required that month; lump: the interest charged. */
  amount: number
}

export interface ForecastMonth {
  month: string
  /** In the base currency (≈ at the selling rate for foreign money). */
  income: number
  regular: number
  living: number
  other: number
  debts: number
  /** «Гроші на витрати до кінця місяця» used this month (base): only what the month was short of. */
  inHand: number
  /** Lost on exchange: buying a foreign currency costs more than selling it gives (≤ 0). */
  exchange: number
  /** Free before the plans; negative — mandatory spending is bigger than income. */
  free: number
  /** Paid this month toward earlier months' shortfall: it comes before any plan. */
  covered: number
  /** Shortfall still uncovered after this month (carried to the next one). */
  owed: number
  /** Put aside this month for a shortfall of later months (known from the forecast); negative — spent on it. */
  reserve: number
  /** The safety margin taken: after the shortfalls, from what would go to the plans (≤ the margin, may be 0). */
  margin: number
  /**
   * What each plan got from the month's money (`base`, `native`) and, payoff only, from its «Уже відкладено» (`saved`,
   * base — never part of the month's money). `done` — the current month only: already put aside in it (native; payoff:
   * paid beyond the required payments, base) — outside the month's money too.
   */
  plans: {
    id: string
    available: number
    base: number
    native: number
    saved: number
    done: number
  }[]
  /** Free money no plan took. */
  left: number
  /** Balances after the month, in each debt's currency. */
  debtBalances: { id: string; balance: number }[]
  /** Each debt's required payment this month (debt currency). */
  debtPayments: { id: string; required: number }[]
  /** Extra paid on each debt this month by payoff plans (debt currency). */
  extraPaid: { id: string; amount: number }[]
  events: PlanEvent[]
  bought: MoneyByCurrency
  sold: MoneyByCurrency
}

export interface PlanDebtResult {
  id: string
  title: string
  currency: Currency
  /** Balance today. */
  balance: number
  closesAt: string | null
  /** What is left on it after the deadline month. */
  leftAtDeadline: number
}

export interface PlanBreakdown {
  month: string
  income: number
  regular: number
  living: number
  other: number
  debts: number
  /** «Гроші на витрати до кінця місяця» used (the current month only). */
  inHand: number
  exchange: number
  free: number
  /** Toward the shortfall of earlier months. */
  covered: number
  /** Put aside for a shortfall of later months. */
  reserve: number
  /** The safety margin taken (after the shortfalls). */
  margin: number
  /** Taken by plans with a higher priority that month. */
  higher: number
  /** What was left for this plan. */
  available: number
}

export interface PlanResult {
  id: string
  kind: PlanKind
  status: PlanStatus
  problem: string | null
  /** The target's currency: the plan's own; a cushion of N months and a payoff plan count in the base one. */
  currency: Currency
  /** First month money goes to it (a past start counts from the current month). */
  start: string
  deadline: string
  /** Months from the start to the deadline, both included (0 — the deadline is behind). */
  months: number
  /** Save, cushion: the target; payoff: the debts today, ≈ in the base currency. */
  target: number
  /**
   * Put aside now, in `currency`: «Уже відкладено» + contributions recorded after it (payoff: less the repayments of its
   * debts recorded after it).
   */
  saved: number
  /** The currency «Уже відкладено» is kept in. */
  savedCurrency: Currency
  /**
   * What the «Уже відкладено» field holds now, in `savedCurrency` (the same as `saved`, before converting). null — a rate
   * it needs is missing, so what is left of it is unknown (the stored figure is not it: payments may come off it).
   */
  savedField: number | null
  /** Payoff: repayments of its debts recorded after «Уже відкладено» was stated, taken from it (base). */
  savedSpent: number
  /**
   * The current month against its plan (`currency`), while the plan runs in it: `plan` — its share, counted from the
   * month's start; `done` — already put aside in it (payoff: paid on its debts, required payments included); `rest` —
   * what the rest of the month still gives it (payoff: the required payments still due + extra); `behind` — what is
   * missing after both (0 — on track).
   */
  month: { month: string; plan: number; done: number; rest: number; behind: number } | null
  /** The plan for the next month (native; payoff: the extra, base): «the new monthly» after falling behind. */
  nextMonthly: number | null
  /** Payoff: what of «Уже відкладено» went into the debts in the plan's first month (base). */
  savedUsed: number
  /** Payoff: what of «Уже відкладено» the debts don't need — it goes to no plan (base). */
  savedExcess: number
  /** target − saved. */
  need: number
  /** Per month it needs: save — an even share of what is left; payoff — a constant extra on top of the minimums (base). */
  monthly: number
  /** What it actually gets in its first month (native; payoff: base) — the schedule shows the rest. */
  firstMonth: number
  /** Saved + put aside by the deadline (save, cushion). */
  byDeadline: number
  shortfall: number
  /** The month it is reached with these numbers, if within 20 years; null — not. */
  reachedAt: string | null
  /** The most it can reach by the deadline (every free money left after higher plans), ≤ target. */
  achievable: number
  debts: PlanDebtResult[]
  /** How the first month was counted. */
  breakdown: PlanBreakdown | null
  /** Regular payments that could be cut (not essential), with their monthly share in the base currency. */
  cuts: { id: string; title: string; amount: number; currency: Currency; monthly: number }[]
  cutsTotal: number
  /** Net foreign currency bought up to the deadline: × 2 is what a rate 2 units higher would cost (≈). */
  fx: { currency: Currency; net: number }[]
}

export interface PlanForecast {
  base: Currency
  rates: ResolvedRate[]
  missingRates: Currency[]
  /** Installments with neither a payment nor a number of payments: nothing is counted until one is set. */
  missingTerms: { id: string; title: string }[]
  income: IncomeForecast
  regular: {
    id: string
    title: string
    amount: number
    currency: Currency
    period: 'monthly' | 'yearly'
    essential: boolean
    /** Per month in its own currency (a yearly one ÷ 12). */
    monthly: number
  }[]
  living: { limits: PlanContext['livingLimits']; suggestions: LivingSuggestion[] }
  other: { set: { currency: Currency; amount: number }[]; suggestions: OtherSuggestion[] }
  /** «Гроші на витрати до кінця місяця» that count now (set this month); [] — none or set in an earlier month. */
  inHand: { currency: Currency; amount: number }[]
  /** Of `inHand`, what is left after the contributions recorded since it was set (what the month counts). */
  inHandLeft: { currency: Currency; amount: number }[]
  months: ForecastMonth[]
  plans: PlanResult[]
  /** The first month whose free money is below 0. */
  deficit: { month: string; amount: number } | null
  /** Debts whose balance grows: the required payment doesn't cover the interest. */
  growing: { id: string; title: string }[]
  /**
   * Regular incomes of this month whose day has passed without «Отримано»: not counted as still to come — the person
   * marks them received (and puts what is left into «Уже відкладено») or they didn't come.
   */
  missedIncome: { id: string; title: string; amount: number; currency: Currency }[]
}

/* ───────────── Simulation ───────────── */

interface Prepared {
  ctx: PlanContext
  base: Currency
  sell: (c: Currency) => number
  buy: (c: Currency) => number
  income: IncomeForecast
  monthlyRegular: PlanForecast['regular']
  day: number
  /** Share of the current month still ahead (today included): 1 on the 1st, ≈ 0,03 on the 31st. */
  rest: number
  /** «Гроші на витрати до кінця місяця» that count this month. */
  inHand: { currency: Currency; amount: number }[]
}

interface PlanState {
  plan: Plan
  kind: PlanKind
  currency: Currency
  start: string
  startIdx: number
  deadlineIdx: number
  target: number | null
  got: number
  reachedIdx: number | null
  debtIds: string[]
  /** Payoff: the constant extra (base) the plan sends on top of the minimums; Infinity — everything available. */
  extra: number | null
  /** Payoff: what it planned to send this month (min of `extra` and what was available). */
  planned: number
  /** Payoff: what of «Уже відкладено» went into the debts (base). */
  savedUsed: number
  firstAsk: number | null
  /** What the plan got in its first month. */
  firstGot: number | null
  avail: number[]
  allocNative: number[]
  allocBase: number[]
  /** Put aside already (see `SavedMoney`). */
  saved: SavedMoney
  /** Each month's plan: save — its share counted from the month's start (native); payoff — the extra (base). */
  asks: number[]
  /** Payoff, current month: what was already paid on its debts beyond their required payments (base). */
  spentNow: number
}

/** What is put aside for a plan now. */
interface SavedMoney {
  /** In the target's currency (payoff: base): «Уже відкладено» + later contributions (payoff: − later repayments). */
  now: number
  /** Of `now`, put aside in the current month (target's currency). */
  thisMonth: number
  /** Payoff: repayments of its debts recorded after «Уже відкладено», taken from it (base). */
  spent: number
  /** Payoff: of `spent`, what repayments dated in the current month took (the pot paid them, not the month's money). */
  spentThisMonth: number
  /** The field «Уже відкладено» now, in its own currency. */
  field: number
}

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
function laterContributions(ctx: PlanContext, p: Plan): NonNullable<PlanContext['contributions']> {
  return (ctx.contributions ?? []).filter(
    (c) => c.planId === p.id && (p.savedAt == null || c.createdAt > p.savedAt)
  )
}

/** A payoff plan's debts' repayments recorded after «Уже відкладено» was stated: paid from it, as far as it goes. */
function laterRepayments(ctx: PlanContext, p: Plan): PlanRepayment[] {
  if (p.kind !== 'payoff') return []
  const mine = p.debtIds ? new Set(p.debtIds) : null
  return (ctx.repayments ?? []).filter(
    (r) => (!mine || mine.has(r.debtId)) && (p.savedAt == null || r.createdAt > p.savedAt)
  )
}

function savedMoney(prep: Prepared, p: Plan): SavedMoney {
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

interface RunResult {
  months: ForecastMonth[]
  states: PlanState[]
  debts: Map<string, DebtState>
  balancesAt: Map<number, Map<string, number>>
}

class Pools {
  private p = new Map<Currency, number>()
  readonly bought: MoneyByCurrency = {}
  readonly sold: MoneyByCurrency = {}
  constructor(private readonly prep: Prepared) {}

  get(c: Currency): number {
    return this.p.get(c) ?? 0
  }
  add(c: Currency, v: number): void {
    this.p.set(c, r2(this.get(c) + v))
  }
  /** Value of everything, in the base currency (foreign surplus at the selling rate). */
  value(): number {
    const base = this.prep.base
    let v = this.get(base)
    for (const [c, x] of this.p) if (c !== base && x > 0) v += x * this.prep.sell(c)
    return r2(v)
  }
  /** Foreign shortfalls are bought with base money; a base shortfall is covered by selling foreign surplus. */
  settle(): void {
    const base = this.prep.base
    for (const [c, x] of [...this.p]) {
      if (c === base || x >= 0) continue
      this.add(base, -(-x * this.prep.buy(c)))
      addTo(this.bought, c, -x)
      this.p.set(c, 0)
    }
    if (this.get(base) < 0) this.drawBase(-this.get(base), null, true)
  }
  /**
   * Settles the month with money in hand (`hand`, spent from): a currency's own shortfall first (no exchange), then
   * `settle`, then what the base currency still lacks — base money in hand, then foreign money in hand sold. Only a
   * shortfall is covered: what is left in hand never enters the pools. Returns what was used, in the base currency.
   */
  settleWith(hand: Map<Currency, number>): number {
    const base = this.prep.base
    const value = (c: Currency, v: number): number => (c === base ? v : v * this.prep.sell(c))
    let used = 0
    for (const [c, v] of hand) {
      const u = Math.min(v, -this.get(c))
      if (u <= CENT) continue
      this.add(c, u)
      hand.set(c, r2(v - u))
      used += value(c, u)
    }
    this.settle()
    const fromBase = Math.min(hand.get(base) ?? 0, -this.get(base))
    if (fromBase > CENT) {
      this.add(base, fromBase)
      hand.set(base, r2((hand.get(base) ?? 0) - fromBase))
      used += fromBase
    }
    for (const [c, v] of hand) {
      const lack = -this.get(base)
      if (lack <= CENT) break
      if (c === base || v <= CENT) continue
      const units = Math.min(v, lack / this.prep.sell(c))
      this.add(base, units * this.prep.sell(c))
      hand.set(c, r2(v - units))
      addTo(this.sold, c, units)
      used += units * this.prep.sell(c)
    }
    return r2(used)
  }
  /** What the month would have after `settle` alone, the pools untouched. */
  settledFree(): number {
    const probe = new Pools(this.prep)
    probe.p = new Map(this.p)
    probe.settle()
    return r2(probe.get(this.prep.base) < 0 ? probe.get(this.prep.base) : probe.value())
  }
  /** Takes `amount` (base value) out of the pools without a trade: money in hand that turned out not to be needed. */
  discard(amount: number): number {
    const base = this.prep.base
    let left = amount
    const fromBase = Math.min(Math.max(0, this.get(base)), left)
    this.add(base, -fromBase)
    left -= fromBase
    for (const [c, x] of [...this.p]) {
      if (left <= CENT) break
      if (c === base || x <= CENT) continue
      const units = Math.min(x, left / this.prep.sell(c))
      this.add(c, -units)
      left -= units * this.prep.sell(c)
    }
    return r2(amount - Math.max(0, left))
  }
  /** Base money: the base pool first, then foreign surplus sold (never `except`). */
  drawBase(amount: number, except: Currency | null, cover = false): number {
    const base = this.prep.base
    let got = cover ? 0 : Math.min(Math.max(0, this.get(base)), amount)
    if (!cover) this.add(base, -got)
    for (const [c, x] of [...this.p]) {
      if (amount - got <= CENT) break
      if (c === base || c === except || x <= CENT) continue
      const rate = this.prep.sell(c)
      const units = Math.min(x, (amount - got) / rate)
      this.add(c, -units)
      addTo(this.sold, c, units)
      got += units * rate
      if (cover) this.add(base, units * rate)
    }
    return r2(got)
  }
  /** Up to `want` of currency `t` for at most `budget` base: same-currency money first, then base money bought. */
  take(t: Currency, want: number, budget: number): { got: number; cost: number } {
    if (want <= CENT || budget <= CENT) return { got: 0, cost: 0 }
    const base = this.prep.base
    if (t === base) {
      const d = this.drawBase(Math.min(want, budget), null)
      return { got: d, cost: d }
    }
    const sell = this.prep.sell(t)
    const buy = this.prep.buy(t)
    let got = Math.min(Math.max(0, this.get(t)), want, budget / sell)
    this.add(t, -got)
    let cost = got * sell
    const rest = want - got
    const room = budget - cost
    if (rest > CENT && room > CENT) {
      const d = this.drawBase(Math.min(rest * buy, room), t)
      got += d / buy
      cost += d
      addTo(this.bought, t, d / buy)
    }
    return { got: r2(got), cost: r2(cost) }
  }
}

function prepare(ctx: PlanContext, rates: ResolvedRate[]): Prepared {
  const base = ctx.settings.baseCurrency
  const rate = (c: Currency, side: 'sell' | 'buy'): number => {
    if (c === base) return 1
    const r = rates.find((x) => x.currency === c)
    // Only reached once every needed rate is set; a currency that is never bought never asks for `buy`.
    return (side === 'sell' ? r?.sell : (r?.buy ?? r?.sell)) ?? 1
  }
  const today = new Date(ctx.now)
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const sell = (c: Currency): number => rate(c, 'sell')
  return {
    ctx,
    base,
    sell,
    buy: (c) => rate(c, 'buy'),
    income: forecastIncome(ctx, sell),
    monthlyRegular: ctx.regularPayments.map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      currency: s.currency,
      period: s.period,
      essential: s.essential,
      monthly: s.period === 'yearly' ? r2(s.amount / 12) : s.amount
    })),
    day: today.getDate(),
    rest: (days - today.getDate() + 1) / days,
    inHand: handLeft(
      ctx,
      (c) => rate(c, 'sell'),
      (c) => rate(c, 'buy')
    )
  }
}

/**
 * What left the money in hand since «Гроші на витрати до кінця місяця» were stated (no time — from an older build — the
 * whole month), and doesn't shrink what the month still needs: contributions to plans, and repayments of debts beyond
 * their required payment (a repayment of a debt with no monthly payment, or of a debt already closed, is all beyond it).
 * Whatever money it really came from, it is taken off the money in hand: more is taken off, never less.
 */
function handOutflows(ctx: PlanContext): { currency: Currency; amount: number }[] {
  const base = ctx.settings.baseCurrency
  const since = ctx.settings.inHandAt ?? null
  const fresh = (x: { at: number; createdAt: number }): boolean =>
    monthOf(x.at) === ctx.month && (since === null || x.createdAt > since)
  const out: { currency: Currency; amount: number }[] = []
  for (const c of ctx.contributions ?? [])
    if (fresh(c)) out.push({ currency: c.currency, amount: c.amount })
  const outflow = (r: PlanRepayment, share: number): void => {
    out.push(
      r.spentCurrency === base && r.spent
        ? { currency: base, amount: r.spent * share }
        : { currency: r.currency, amount: r.amount * share }
    )
  }
  // Only a payment for this month can be its required payment: one for another month (a late one, a prepayment) shrinks
  // no need of this month — it is all outflow.
  const byDebt = new Map<string, PlanRepayment[]>()
  for (const r of ctx.repayments ?? []) {
    if (!fresh(r)) continue
    if ((r.forMonth ?? monthOf(r.at)) !== ctx.month) outflow(r, 1)
    else byDebt.set(r.debtId, [...(byDebt.get(r.debtId) ?? []), r])
  }
  for (const [id, list] of byDebt) {
    const d = ctx.debts.find((x) => x.id === id)
    const paid = list.reduce((a, r) => a + r.amount, 0)
    // A payment inside the start balance (`paidByStart`) left nothing required this month: all of it is beyond.
    const above =
      !d || d.required === null || d.paidByStart
        ? paid
        : Math.min(paid, Math.max(0, d.paidThisMonth - d.required))
    if (above <= CENT || paid <= 0) continue
    for (const r of list) outflow(r, above / paid)
  }
  return out
}

/**
 * «Гроші на витрати до кінця місяця» less what left that money since they were stated (`handOutflows`): it is no longer
 * for the rest of the month. Another currency takes its own money first, then the base one (valued at the buying rate)
 * and the rest (at the selling one): more is taken off, never less.
 */
function handLeft(
  ctx: PlanContext,
  sell: (c: Currency) => number,
  buy: (c: Currency) => number
): { currency: Currency; amount: number }[] {
  const base = ctx.settings.baseCurrency
  const hand = new Map(inHandOf(ctx.settings, ctx.month).map((h) => [h.currency, h.amount]))
  if (!hand.size) return []
  for (const c of handOutflows(ctx)) {
    let left = c.amount
    const own = Math.min(hand.get(c.currency) ?? 0, left)
    if (own > 0) hand.set(c.currency, r2((hand.get(c.currency) ?? 0) - own))
    left -= own
    let value = c.currency === base ? left : left * buy(c.currency)
    for (const cur of [base, ...[...hand.keys()].filter((x) => x !== base)]) {
      if (value <= CENT) break
      const have = hand.get(cur) ?? 0
      if (have <= CENT) continue
      const units = Math.min(have, cur === base ? value : value / sell(cur))
      hand.set(cur, r2(have - units))
      value -= cur === base ? units : units * sell(cur)
    }
  }
  return [...hand]
    .filter(([, amount]) => amount > CENT)
    .map(([currency, amount]) => ({ currency, amount }))
}

/**
 * What is left of «Гроші на витрати до кінця місяця» now (main keeps it when they are set again without touching a
 * currency). null — a rate it needs is missing.
 */
export function inHandLeftNow(ctx: PlanContext): { currency: Currency; amount: number }[] | null {
  const base = ctx.settings.baseCurrency
  const out = handOutflows(ctx)
  const needs = new Set<Currency>([
    ...inHandOf(ctx.settings, ctx.month).map((h) => h.currency),
    ...out.map((o) => o.currency)
  ])
  needs.delete(base)
  const rates = resolveRates(ctx, [...needs], new Set())
  if (out.length && rates.some((r) => r.sell === null)) return null
  return prepare(ctx, rates).inHand
}

/** One month of `run`, as its plan steps see it. */
interface MonthRun {
  prep: Prepared
  idx: number
  month: string
  current: boolean
  ahead: Map<string, number[]> | null
  pools: Pools
  debts: Map<string, DebtState>
  dm: Map<string, DebtMonth>
  pay: Map<string, number>
  extraPaid: Map<string, number>
  claimed: Set<string>
  planRows: ForecastMonth['plans']
  /** A whole month of mandatory spending. */
  fullMonth: number
  toBase: (c: Currency, v: number) => number
  toBaseBuy: (c: Currency, v: number) => number
}

/** A payoff plan in one month of `run`: «Уже відкладено» first, then its extra, debt by debt in its order. */
function payoffMonth(step: MonthRun, st: PlanState, available: number): void {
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
function saveMonth(step: MonthRun, st: PlanState, available: number): void {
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

/**
 * The months, plan by plan in priority order. `ahead` — each plan's money available in later months from a previous
 * pass: a plan takes now what the later months can't give (otherwise an even share would leave money unused in the
 * rich months and miss the target in the poor ones). `extraIncome` — added to every month (the «earn more» search).
 * A month whose mandatory spending is bigger than its income leaves a shortfall that the next months cover first:
 * no plan gets money that isn't there.
 */
function run(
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
  const received = new Set(ctx.current.receivedRegular)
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
    for (const r of ctx.regularIncomes)
      if (
        regularIncomeExpected(r, month, false) &&
        // This month: only what is still to come — received, or its day passed unmarked, it is not counted.
        !(current && (received.has(r.id) || dueInMonth(month, r.day) < ctx.now))
      )
        inc(r.currency, r.amount)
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
      fullMonth += toBase(s.currency, s.monthly)
      if (current && paidRegular.has(s.id)) continue
      regular += out(s.currency, s.monthly)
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

/**
 * The last month something changes the money by itself: a debt's due month, an installment's last payment, a card's
 * grace end (+1 for its lump), a regular payment's start. The forecast runs at least that far — a shortfall there must
 * be seen by every plan before it, whatever their deadlines.
 */
function eventsUntil(ctx: PlanContext): number {
  let last = 0
  const at = (ts: number | null): void => {
    if (ts !== null) last = Math.max(last, monthDiff(ctx.month, monthOf(ts)))
  }
  for (const d of ctx.debts) {
    at(d.dueAt)
    if (d.kind === 'card' && d.graceUntil !== null)
      last = Math.max(last, monthDiff(ctx.month, monthOf(d.graceUntil)) + 1)
    if (d.kind === 'installment' && d.paymentsLeft !== null)
      last = Math.max(last, monthDiff(ctx.month, monthOf(scheduleStart(d))) + d.paymentsLeft + 1)
  }
  for (const s of ctx.regularPayments) at(s.startedAt)
  return last
}

const isMonthsCushion = (p: Pick<Plan, 'kind' | 'cushionMonths' | 'amount'>): boolean =>
  p.kind === 'cushion' && !!p.cushionMonths && !(p.amount && p.amount > 0)

/**
 * The smallest constant extra per month (whole base units, on top of the required payments) that closes every debt of
 * the plan by its deadline month, sending it in the plan's order — at most what each month can give (`now` this month,
 * `caps` later, from the previous pass; no caps — unlimited). Infinity — even everything available doesn't close them:
 * the plan takes all it can. Bounded: paying everything at once always closes them when nothing caps it.
 */
function solveExtra(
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

/* ───────────── The forecast ───────────── */

/** Every currency the forecast touches besides the base one, and those something may have to be bought in. */
function usedCurrencies(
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
function simulate(prep: Prepared, plans: Plan[], extraIncome: number): RunResult {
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

function statusOf(st: PlanState, ctx: PlanContext, months: ForecastMonth[]): PlanStatus {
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
function problemOf(p: Plan, month: string): string | null {
  return planProblem(p) ?? (p.deadline > latestDeadline(month) ? TOO_FAR : null)
}

interface Setup {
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

function setup(ctx: PlanContext): Setup {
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

function resultOf(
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

/** Close enough for an estimate («≈»): within 0,2 % or one unit. The found side always fits, so rounding never lies. */
const near = (lo: number, hi: number): boolean => hi - lo <= Math.max(1, Math.abs(hi) * 0.002)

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
