/**
 * Фінплани engine: a pure month-by-month cash model shared by main and the renderer. The code computes every number;
 * nothing here is guessed by AI. All results are approximate («≈»): banks count interest daily, rates move.
 *
 * One month (starting with the current one):
 *   income   = regular incomes as they are + the forecast of the rest (median of 6 full months / last month / own sum);
 *   − regular payments (yearly ones as 1/12 every month: the money is put aside, so the billing month never runs short)
 *   − living limits − other monthly spending (set by the person) − required debt payments − safety margin
 *   = free money. Every currency is its own pool first: income in a currency covers what is due in the same currency
 *   without conversion; a shortfall in a foreign currency is bought with the base one (buying rate), a shortfall in the
 *   base one is covered by selling foreign surplus (selling rate).
 * Free money goes to the plans by priority: each takes its even share (what is left ÷ months left), the money one plan
 * took is never offered to the next. A payoff plan sends a constant extra on top of the minimum payments, debt by debt
 * in the chosen order; a closed debt stops needing its minimum, which frees money in the months after.
 */
import type { Currency } from './crm'
import { CENT, r2 } from './debts'
import { monthlyRate, paymentsLeftAt, requiredPayment, type DebtTerms } from './debt-estimates'
import {
  dueInMonth,
  regularIncomeExpected,
  type ExpenseCategory,
  type MoneyByCurrency
} from './finance'
import {
  addMonths,
  HISTORY_MIN,
  monthDiff,
  monthEnd,
  monthOf,
  planProblem,
  type DebtOrder,
  type IncomeMode,
  type Plan,
  type PlanContext,
  type PlanDebt,
  type PlanKind
} from './plans'

/** Months simulated at most (20 years): past it a plan «doesn't close» with these numbers. */
export const HORIZON_MAX = 240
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
  /** set — entered; sell — not entered, the selling rate is used (said next to it). */
  buyFrom: 'set' | 'sell' | null
  withdrawalAt: number | null
}

function resolveRates(ctx: PlanContext, used: Currency[]): ResolvedRate[] {
  const base = ctx.settings.baseCurrency
  return used
    .filter((c) => c !== base)
    .map((c) => {
      const set = ctx.settings.rates.find((r) => r.currency === c)
      const last = ctx.lastRates.find((r) => r.currency === c)
      const sell = set?.sell ?? last?.rate ?? null
      const sellFrom = set?.sell ? 'set' : last ? 'withdrawal' : null
      const buy = set?.buy ?? sell
      return {
        currency: c,
        sell,
        buy,
        sellFrom,
        buyFrom: set?.buy ? 'set' : sell !== null ? 'sell' : null,
        withdrawalAt: sellFrom === 'withdrawal' ? (last?.at ?? null) : null
      }
    })
}

/* ───────────── Income forecast ───────────── */

export interface IncomeForecast {
  /** What the person chose. */
  mode: IncomeMode
  /** What is used: own sum while there are fewer than 3 full months of history. */
  used: IncomeMode
  /** Full months of history behind the median (0–6). */
  historyMonths: number
  /** Each full month: contract income after the average withdrawal fee + one-off income. */
  months: { month: string; amounts: MoneyByCurrency }[]
  fees: { currency: Currency; share: number }[]
  /** The non-regular income per month that the plan counts on. */
  other: MoneyByCurrency
  /** Own mode without a sum: nothing is counted besides regular incomes. */
  ownMissing: boolean
  regular: { id: string; title: string; amount: number; currency: Currency }[]
}

export function forecastIncome(ctx: PlanContext): IncomeForecast {
  const s = ctx.settings
  const fee = (c: Currency): number =>
    Math.min(1, Math.max(0, ctx.withdrawalFees.find((f) => f.currency === c)?.share ?? 0))
  const months = ctx.incomeHistory.map((h) => {
    const amounts: MoneyByCurrency = {}
    for (const [c, v] of Object.entries(h.contracts) as [Currency, number][])
      addTo(amounts, c, v * (1 - fee(c)))
    for (const [c, v] of Object.entries(h.oneOff) as [Currency, number][]) addTo(amounts, c, v)
    return { month: h.month, amounts }
  })
  const enough = months.length >= HISTORY_MIN
  const used: IncomeMode = enough ? s.incomeMode : 'own'
  const other: MoneyByCurrency = {}
  if (used === 'own') {
    if (s.incomeOwn) other[s.baseCurrency] = r2(s.incomeOwn)
  } else if (used === 'last') {
    for (const [c, v] of Object.entries(months[months.length - 1].amounts) as [Currency, number][])
      if (v > 0) other[c] = r2(v)
  } else {
    const currencies = new Set(months.flatMap((m) => Object.keys(m.amounts) as Currency[]))
    // Each currency on its own: currencies are never mixed in the history; a month without it counts as 0.
    for (const c of currencies) {
      const v = median(months.map((m) => m.amounts[c] ?? 0))
      if (v > 0) other[c] = v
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
  let interest = rate > 0 ? r2(s.b * rate) : 0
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
  const feeNow = fee > 0 && (t.feeStopsEarly || left === null || left > 0) ? fee : 0
  const due = r2(s.b + interest + feeNow)
  const rest =
    installment && !t.feeStopsEarly && fee > 0 && left !== null ? fee * Math.max(0, left - 1) : 0
  const closeCost = r2(due + rest)
  let required: number
  if (current && t.required !== null) {
    required = Math.max(0, r2(t.required - t.paidThisMonth))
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
    deferredNext: deferred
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
    startAt: d.startAt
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
  margin: number
  /** Lost on exchange: buying a foreign currency costs more than selling it gives (≤ 0). */
  exchange: number
  /** Free before the plans; negative — mandatory spending is bigger than income. */
  free: number
  plans: { id: string; available: number; base: number; native: number }[]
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
  margin: number
  exchange: number
  free: number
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
  saved: number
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
  /** More income per month (base) that would make it fit; null — not needed or not reachable. */
  earnMore: number | null
  /** Net foreign currency bought up to the deadline: × 2 is what a rate 2 units higher would cost (≈). */
  fx: { currency: Currency; net: number }[]
}

export interface PlanForecast {
  base: Currency
  rates: ResolvedRate[]
  missingRates: Currency[]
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
  months: ForecastMonth[]
  plans: PlanResult[]
  /** The first month whose free money is below 0. */
  deficit: { month: string; amount: number } | null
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
  extra: number | null
  shortPrev: boolean
  firstAsk: number | null
  /** What the plan got in its first month. */
  firstGot: number | null
  avail: number[]
  allocNative: number[]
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
    return (side === 'sell' ? r?.sell : r?.buy) ?? 1
  }
  return {
    ctx,
    base,
    sell: (c) => rate(c, 'sell'),
    buy: (c) => rate(c, 'buy'),
    income: forecastIncome(ctx),
    monthlyRegular: ctx.regularPayments.map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      currency: s.currency,
      period: s.period,
      essential: s.essential,
      monthly: s.period === 'yearly' ? r2(s.amount / 12) : s.amount
    })),
    day: new Date(ctx.now).getDate()
  }
}

/**
 * The months, plan by plan in priority order. `ahead` — each plan's money available in later months from a previous
 * pass: a plan takes now what the later months can't give (otherwise an even share would leave money unused in the
 * rich months and miss the target in the poor ones). `extraIncome` — added to every month (the «earn more» search).
 */
function run(
  prep: Prepared,
  plans: Plan[],
  ahead: Map<string, number[]> | null,
  extraIncome: number
): RunResult {
  const { ctx, base, sell, buy } = prep
  const toBase = (c: Currency, v: number): number => (c === base ? v : v * sell(c))
  const debts = new Map(ctx.debts.map((d) => [d.id, newDebtState(d)]))
  const states: PlanState[] = plans.map((p) => {
    const start = p.startMonth > ctx.month ? p.startMonth : ctx.month
    const debtIds =
      p.kind === 'payoff'
        ? (p.debtIds ?? ctx.debts.map((d) => d.id)).filter((id) => debts.has(id))
        : []
    const months = p.kind === 'cushion' && p.cushionMonths && !(p.amount && p.amount > 0)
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
      shortPrev: false,
      firstAsk: null,
      firstGot: null,
      avail: [],
      allocNative: []
    }
  })
  // A year at least: the schedule of the debts is worth seeing even when every plan ends sooner.
  const lastIdx = Math.max(MIN_MONTHS - 1, ...states.map((s) => s.deadlineIdx))
  const months: ForecastMonth[] = []
  const balancesAt = new Map<number, Map<string, number>>()

  for (let idx = 0; idx < HORIZON_MAX; idx++) {
    const month = addMonths(ctx.month, idx)
    const current = idx === 0
    const pools = new Pools(prep)
    const incomeBy: MoneyByCurrency = {}
    const inc = (c: Currency, v: number): void => {
      if (v <= 0) return
      pools.add(c, v)
      addTo(incomeBy, c, v)
    }
    for (const [c, v] of Object.entries(prep.income.other) as [Currency, number][]) inc(c, v)
    for (const r of ctx.regularIncomes)
      if (regularIncomeExpected(r, month, false)) inc(r.currency, r.amount)
    if (extraIncome > 0) inc(base, extraIncome)

    let regular = 0
    let living = 0
    let other = 0
    let debtSum = 0
    const out = (c: Currency, v: number): number => {
      pools.add(c, -v)
      return toBase(c, v)
    }
    for (const s of prep.monthlyRegular) {
      const raw = ctx.regularPayments.find((x) => x.id === s.id)
      if (raw?.startedAt && raw.startedAt > monthEnd(month)) continue
      regular += out(s.currency, s.monthly)
    }
    for (const l of ctx.livingLimits) living += out(l.currency, l.amount)
    for (const o of ctx.settings.otherSpending) if (o.amount > 0) other += out(o.currency, o.amount)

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
    const margin = ctx.settings.margin
    if (margin > 0) pools.add(base, -margin)

    const incomeBase = Object.entries(incomeBy).reduce(
      (a, [c, v]) => a + toBase(c as Currency, v ?? 0),
      0
    )
    const flat = r2(incomeBase - regular - living - other - debtSum - margin)
    pools.settle()
    const free = r2(pools.get(base) < 0 ? pools.get(base) : pools.value())
    const exchange = r2(Math.min(0, free - flat))
    const planRows: ForecastMonth['plans'] = []
    const extraPaid = new Map<string, number>()

    for (const st of states) {
      if (idx < st.startIdx) continue
      // Recorded even once reached: the next pass reads what each month could give it.
      const available = Math.max(0, pools.value())
      st.avail[idx] = available
      if (st.reachedIdx !== null) continue
      if (st.kind === 'payoff') {
        const open = st.debtIds.map((id) => debts.get(id)!).filter((s) => !s.closed)
        if (!open.length) {
          st.reachedIdx = idx
          continue
        }
        let budget = Infinity
        if (idx <= st.deadlineIdx) {
          if (st.extra === null || (st.shortPrev && available >= st.extra))
            st.extra = solveExtra(
              prep,
              open,
              st.plan.debtOrder,
              month,
              idx,
              st.deadlineIdx,
              current
            )
          budget = st.extra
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
        if (st.firstAsk === null) st.firstAsk = st.extra ?? r2(spent)
        if (st.firstGot === null) st.firstGot = r2(spent)
        if (idx <= st.deadlineIdx) st.shortPrev = spent < (st.extra ?? 0) - 1
        planRows.push({ id: st.plan.id, available, base: r2(spent), native: r2(spent) })
        st.allocNative[idx] = r2(spent)
        continue
      }
      if (st.target === null) {
        // N months of mandatory spending, counted on the plan's first month.
        st.target = ceilUnit((st.plan.cushionMonths ?? 0) * (regular + living + other + debtSum))
      }
      const remaining = r2(st.target - st.plan.saved - st.got)
      if (remaining <= CENT) {
        st.reachedIdx = idx
        continue
      }
      const left = st.deadlineIdx - idx + 1
      const even = left >= 1 ? ceilUnit(remaining / left) : remaining
      let ask = even
      const future = ahead?.get(st.plan.id)
      if (future && left > 1) {
        let later = 0
        for (let k = idx + 1; k <= Math.min(st.deadlineIdx, HORIZON_MAX - 1); k++)
          later += future[k] ?? 0
        const laterNative = st.currency === base ? later : later / buy(st.currency)
        ask = Math.max(ask, ceilUnit(remaining - laterNative))
      }
      ask = Math.min(ask, remaining)
      if (st.firstAsk === null) st.firstAsk = Math.min(even, remaining)
      const { got, cost } = pools.take(st.currency, ask, Infinity)
      if (st.firstGot === null) st.firstGot = got
      st.got = r2(st.got + got)
      st.allocNative[idx] = got
      planRows.push({ id: st.plan.id, available, base: cost, native: got })
      if (st.target - st.plan.saved - st.got <= CENT) st.reachedIdx = idx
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
      margin: r2(margin),
      exchange,
      free,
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
 * The smallest constant extra per month (whole base units, on top of the required payments) that closes every debt of
 * the plan by its deadline month, sending it in the plan's order. Paying everything at once always works, so the
 * search is bounded.
 */
function solveExtra(
  prep: Prepared,
  open: DebtState[],
  order: DebtOrder,
  month: string,
  idx: number,
  deadlineIdx: number,
  current: boolean
): number {
  const { base, buy } = prep
  const toBaseBuy = (c: Currency, v: number): number => (c === base ? v : v * buy(c))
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
      let budget = extra
      for (const s of ordered([...charges.keys()], order, prep.ctx.now, toBaseBuy)) {
        const c = charges.get(s)!
        const rate = s.d.currency === base ? 1 : buy(s.d.currency)
        const give = Math.min(Math.max(0, c.closeCost - c.required), budget / rate)
        budget -= give * rate
        debtApply(s, c, c.required + give, k)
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
  hi = Math.ceil(hi) + 1
  if (!Number.isFinite(hi) || !closes(hi)) return Number.isFinite(hi) ? hi : 0
  let lo = 0
  if (closes(0)) return 0
  for (let i = 0; i < SEARCH_STEPS && hi - lo > 1; i++) {
    const mid = Math.floor((lo + hi) / 2)
    if (closes(mid)) hi = mid
    else lo = mid
  }
  return hi
}

/* ───────────── The forecast ───────────── */

/** Every currency the forecast touches besides the base one: each needs its rates. */
function usedCurrencies(ctx: PlanContext, income: IncomeForecast, plans: Plan[]): Currency[] {
  const out = new Set<Currency>()
  for (const c of Object.keys(income.other) as Currency[]) out.add(c)
  for (const r of ctx.regularIncomes) if (r.active) out.add(r.currency)
  for (const s of ctx.regularPayments) out.add(s.currency)
  for (const l of ctx.livingLimits) out.add(l.currency)
  for (const o of ctx.settings.otherSpending) if (o.amount > 0) out.add(o.currency)
  for (const d of ctx.debts) out.add(d.currency)
  for (const p of plans) if (p.kind !== 'payoff') out.add(p.currency)
  out.delete(ctx.settings.baseCurrency)
  return [...out]
}

/** Runs twice: the second pass knows each plan's money in later months (see `run`). */
function simulate(prep: Prepared, plans: Plan[], extraIncome: number): RunResult {
  const first = run(prep, plans, null, extraIncome)
  const ahead = new Map(first.states.map((s) => [s.plan.id, s.avail]))
  return run(prep, plans, ahead, extraIncome)
}

function statusOf(st: PlanState, ctx: PlanContext, months: ForecastMonth[]): PlanStatus {
  if (st.kind === 'payoff' && !st.debtIds.length) return 'nothing'
  if (st.reachedIdx !== null && st.reachedIdx <= st.deadlineIdx) {
    if (st.reachedIdx === st.startIdx && st.kind !== 'payoff' && st.got <= CENT) return 'done'
    // Debts closed by their required payments alone in months whose income doesn't even cover them: on paper only.
    const short =
      st.kind === 'payoff' && months.slice(0, st.reachedIdx + 1).some((m) => m.free < -CENT)
    if (!short) return 'fits'
  }
  return st.plan.deadline < ctx.month ? 'past' : 'short'
}

/**
 * The whole answer for every plan. Plans with their own problem (`planProblem`) are left out of the money and say so;
 * without a rate for a foreign currency in use nothing is counted (never 1:1).
 */
export function forecastPlans(ctx: PlanContext): PlanForecast {
  const income = forecastIncome(ctx)
  const valid = ctx.plans.filter((p) => planProblem(p) === null)
  const rates = resolveRates(ctx, usedCurrencies(ctx, income, valid))
  const missingRates = rates.filter((r) => r.sell === null || r.buy === null).map((r) => r.currency)
  const prep = prepare(ctx, rates)
  const out: PlanForecast = {
    base: prep.base,
    rates,
    missingRates,
    income,
    regular: prep.monthlyRegular,
    living: { limits: ctx.livingLimits, suggestions: livingSuggestions(ctx) },
    other: {
      set: ctx.settings.otherSpending.filter((o) => o.amount > 0),
      suggestions: otherSuggestions(ctx)
    },
    months: [],
    plans: [],
    deficit: null
  }
  const blank = (p: Plan, status: PlanStatus, problem: string | null): PlanResult => ({
    id: p.id,
    kind: p.kind,
    status,
    problem,
    currency: p.currency,
    start: p.startMonth > ctx.month ? p.startMonth : ctx.month,
    deadline: p.deadline,
    months: Math.max(
      0,
      monthDiff(p.startMonth > ctx.month ? p.startMonth : ctx.month, p.deadline) + 1
    ),
    target: p.amount ?? 0,
    saved: p.saved,
    need: Math.max(0, r2((p.amount ?? 0) - p.saved)),
    monthly: 0,
    firstMonth: 0,
    byDeadline: p.saved,
    shortfall: 0,
    reachedAt: null,
    achievable: p.saved,
    debts: [],
    breakdown: null,
    cuts: [],
    cutsTotal: 0,
    earnMore: null,
    fx: []
  })
  if (missingRates.length) {
    out.plans = ctx.plans.map((p) =>
      blank(p, planProblem(p) ? 'invalid' : 'needs-rate', planProblem(p))
    )
    return out
  }
  const sim = simulate(prep, valid, 0)
  out.months = sim.months
  const neg = sim.months.find((m) => m.free < -CENT)
  out.deficit = neg ? { month: neg.month, amount: r2(-neg.free) } : null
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
    const problem = planProblem(p)
    if (problem) return blank(p, 'invalid', problem)
    const st = sim.states.find((s) => s.plan.id === p.id)!
    return resultOf(st, sim, prep, valid, cuts, cutsTotal)
  })
  return out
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
  const atDeadline = (idx: number): number => Math.min(idx, sim.months.length - 1)
  const lastIdx = atDeadline(st.deadlineIdx)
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
    need = Math.max(0, r2(target - p.saved))
    let put = 0
    let avail = 0
    for (let k = st.startIdx; k <= Math.min(st.deadlineIdx, sim.months.length - 1); k++) {
      put += st.allocNative[k] ?? 0
      avail += st.avail[k] ?? 0
    }
    byDeadline = r2(p.saved + put)
    const availNative = st.currency === base ? avail : avail / prep.buy(st.currency)
    achievable = r2(Math.min(target, p.saved + Math.max(put, availNative)))
  }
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
      margin: firstRow.margin,
      exchange: firstRow.exchange,
      free: firstRow.free,
      higher,
      available: own?.available ?? Math.max(0, r2(firstRow.free - higher))
    }
  }
  const fx: PlanResult['fx'] = []
  const nets = new Map<Currency, number>()
  for (let k = 0; k <= Math.min(Math.max(st.deadlineIdx, 0), sim.months.length - 1); k++) {
    const m = sim.months[k]
    for (const [c, v] of Object.entries(m.bought) as [Currency, number][])
      nets.set(c, (nets.get(c) ?? 0) + v)
    for (const [c, v] of Object.entries(m.sold) as [Currency, number][])
      nets.set(c, (nets.get(c) ?? 0) - v)
  }
  for (const [c, v] of nets) if (Math.abs(v) > CENT) fx.push({ currency: c, net: r2(v) })
  const result: PlanResult = {
    id: p.id,
    kind: p.kind,
    status,
    problem: null,
    currency: st.currency,
    start: st.start,
    deadline: p.deadline,
    months,
    target,
    saved: st.kind === 'payoff' ? 0 : p.saved,
    need,
    monthly: st.firstAsk ?? 0,
    firstMonth: st.firstGot ?? 0,
    byDeadline,
    shortfall,
    // Reached «on paper» by the deadline yet short (mandatory payments bigger than income): no month to move to.
    reachedAt:
      st.reachedIdx !== null && !(status === 'short' && st.reachedIdx <= st.deadlineIdx)
        ? addMonths(ctx.month, st.reachedIdx)
        : null,
    achievable,
    debts,
    breakdown,
    cuts: status === 'short' || status === 'past' ? cuts : [],
    cutsTotal: status === 'short' || status === 'past' ? cutsTotal : 0,
    earnMore: null,
    fx
  }
  if (status === 'short') result.earnMore = earnMore(prep, plans, p.id)
  return result
}

/**
 * How much more income per month (base, whole units) makes the plan fit — the plans above it get theirs first, so
 * their shortfall is included. null — even a lot more would not do (the deadline is too close for the debts' terms).
 */
function earnMore(prep: Prepared, plans: Plan[], id: string): number | null {
  const fits = (x: number): boolean => {
    const run = simulate(prep, plans, x)
    const st = run.states.find((s) => s.plan.id === id)!
    const s = statusOf(st, prep.ctx, run.months)
    return s === 'fits' || s === 'done'
  }
  let hi = 1000
  let ok = false
  for (let i = 0; i < 24 && hi <= 1e10; i++, hi *= 4) {
    if (fits(hi)) {
      ok = true
      break
    }
  }
  if (!ok) return null
  let lo = 0
  for (let i = 0; i < SEARCH_STEPS && hi - lo > 1; i++) {
    const mid = Math.floor((lo + hi) / 2)
    if (fits(mid)) hi = mid
    else lo = mid
  }
  return hi
}
