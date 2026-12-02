/**
 * Personal finance around freelancing: income (net of platform fees, derived from contract payments) and other
 * income (one-off and regular, marked «Отримано» per month), regular payments (`subscriptions` in code) with a
 * per-month paid checklist, one-off expenses, «На життя» limits per category, withdrawals with FX.
 */
import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, timestampSchema, urlSchema, patchOf } from './common'
import { CURRENCIES, type Currency } from './crm'

export const EXPENSE_CATEGORIES = [
  'subscription',
  'connects',
  'software',
  'hardware',
  'phone',
  'internet',
  'education',
  'taxes',
  'bank',
  'housing',
  'groceries',
  'transport',
  'health',
  'fun',
  'interest',
  'other'
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

/** The category's name in the interface (and in what a finance plan explanation sends to AI). */
export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  subscription: 'Підписки',
  connects: 'Конекти',
  software: 'Софт і сервіси',
  hardware: 'Техніка',
  phone: 'Телефон',
  internet: 'Інтернет',
  education: 'Навчання',
  taxes: 'Податки',
  bank: 'Банк і комісії',
  housing: 'Житло',
  groceries: 'Продукти',
  transport: 'Транспорт',
  health: 'Здоров’я',
  fun: 'Розваги',
  interest: 'Відсотки й комісії за боргами',
  other: 'Інше'
}

/**
 * What a person can pick for an expense or a regular payment: everything but «interest» — interest and fees on debts
 * come only from the debt's history (Борги), so they can't be entered here a second time.
 */
export type ExpenseInputCategory = Exclude<ExpenseCategory, 'interest'>
export const EXPENSE_INPUT_CATEGORIES = EXPENSE_CATEGORIES.filter(
  (c): c is ExpenseInputCategory => c !== 'interest'
) as [ExpenseInputCategory, ...ExpenseInputCategory[]]

/* ───────────── Subscriptions ───────────── */

export const SUBSCRIPTION_PERIODS = ['monthly', 'yearly'] as const
export type SubscriptionPeriod = (typeof SUBSCRIPTION_PERIODS)[number]

export const subscriptionInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  amount: z.number().min(0).max(1_000_000),
  currency: z.enum(CURRENCIES).default('USD'),
  period: z.enum(SUBSCRIPTION_PERIODS).default('monthly'),
  /** Day of month it is charged (1–31). */
  billingDay: z.number().int().min(1).max(31).default(1),
  /** For yearly: month index 0–11. */
  billingMonth: z.number().int().min(0).max(11).default(0),
  category: z.enum(EXPENSE_INPUT_CATEGORIES).default('subscription'),
  url: urlSchema.default(''),
  note: z.string().max(5000).default(''),
  active: z.boolean().default(true),
  startedAt: timestampSchema.nullable().default(null),
  /**
   * false — a client pays it (their server, hosting): it stays on the list and in the calendar, but no Finance
   * total, month sum, chart or weekly review counts it.
   */
  ownExpense: z.boolean().default(true),
  /** «Обов’язковий» (rent, phone) or one that could be cut — finance plans suggest cutting the latter. */
  essential: z.boolean().default(true)
})
export const subscriptionPatchSchema = patchOf(subscriptionInputSchema)
export type SubscriptionInput = z.input<typeof subscriptionInputSchema>
export type SubscriptionPatch = z.input<typeof subscriptionPatchSchema>

export interface Subscription {
  id: string
  title: string
  amount: number
  currency: Currency
  period: SubscriptionPeriod
  billingDay: number
  billingMonth: number
  category: ExpenseInputCategory
  url: string
  note: string
  active: boolean
  startedAt: number | null
  ownExpense: boolean
  essential: boolean
  createdAt: number
  updatedAt: number
  /** The access (Клієнти й проєкти › Доступи) this subscription pays for; null — none. */
  credential: SubscriptionCredential | null
}

/** Back link from a subscription to its access: the access lives on its client's or project's page. */
export interface SubscriptionCredential {
  id: string
  label: string
  owner: { type: 'client' | 'project'; id: string } | null
}

/**
 * The next billing day on or after `at` (noon, local — as the month list places it): the billing day clamped to
 * the month's length, yearly ones in their month; not before the month it started in. null — switched off.
 */
export function nextBillingAt(
  s: Pick<Subscription, 'period' | 'billingDay' | 'billingMonth' | 'active' | 'startedAt'>,
  at = Date.now()
): number | null {
  if (!s.active) return null
  const from = new Date(Math.max(at, s.startedAt ?? 0))
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
  const on = (y: number, m: number): number =>
    new Date(y, m, Math.min(s.billingDay, new Date(y, m + 1, 0).getDate()), 12).getTime()
  for (let i = 0; i < 25; i++) {
    const y = from.getFullYear()
    const m = from.getMonth() + i
    if (s.period === 'yearly' && ((m % 12) + 12) % 12 !== s.billingMonth) continue
    const due = on(y, m)
    if (due >= today) return due
  }
  return null
}

/** A subscription as it appears in a given month: due or not, paid or not. */
export interface SubscriptionMonthRow extends Subscription {
  dueAt: number
  /** Expense created when it was marked paid this month. */
  expenseId: string | null
  paidAmount: number | null
}

/* ───────────── Expenses ───────────── */

export const expenseInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  amount: z.number().min(0).max(100_000_000),
  currency: z.enum(CURRENCIES).default('USD'),
  category: z.enum(EXPENSE_INPUT_CATEGORIES).default('other'),
  at: timestampSchema,
  subscriptionId: idSchema.nullable().default(null),
  note: z.string().max(5000).default('')
})
export const expensePatchSchema = patchOf(expenseInputSchema)
export type ExpenseInput = z.input<typeof expenseInputSchema>
export type ExpensePatch = z.input<typeof expensePatchSchema>

export interface Expense {
  id: string
  title: string
  amount: number
  currency: Currency
  category: ExpenseCategory
  at: number
  subscriptionId: string | null
  /**
   * Interest or a fee of a debt («Я винен»): a read-only row derived from the debt's history (its id is the entry's
   * id). It is changed in Борги only; Витрати can't edit or delete it.
   */
  debtId: string | null
  note: string
  createdAt: number
}

/* ───────────── Other income ───────────── */

export const INCOME_KINDS = ['salary', 'side', 'gift', 'sale', 'other'] as const
export type IncomeKind = (typeof INCOME_KINDS)[number]

/** One-off income besides contracts. Same ceiling as an expense; never a contract payment (those stay in CRM). */
export const incomeInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  amount: z.number().min(0).max(100_000_000),
  currency: z.enum(CURRENCIES).default('UAH'),
  kind: z.enum(INCOME_KINDS).default('other'),
  at: timestampSchema,
  note: z.string().max(MAX.note).default('')
})
export const incomePatchSchema = patchOf(incomeInputSchema)
export type IncomeInput = z.input<typeof incomeInputSchema>
export type IncomePatch = z.input<typeof incomePatchSchema>

export interface Income {
  id: string
  title: string
  amount: number
  currency: Currency
  kind: IncomeKind
  at: number
  /** Created by marking this regular income «Отримано» for a month; null — entered by hand. */
  regularId: string | null
  /** yyyy-mm it was received for — not its date: the date may be moved to another month. */
  regularMonth: string | null
  note: string
  createdAt: number
  updatedAt: number
}

/** A monthly income (salary; twice a month = two of them): expected every month, counted once received. */
export const regularIncomeInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  amount: z.number().min(0).max(100_000_000),
  currency: z.enum(CURRENCIES).default('UAH'),
  kind: z.enum(INCOME_KINDS).default('salary'),
  /** Day of month it comes (1–31, clamped to the month's length). */
  day: z.number().int().min(1).max(31).default(1),
  active: z.boolean().default(true),
  /** Expected from this day on: a month whose day falls before it doesn't expect it. */
  startedAt: timestampSchema.nullable().default(null),
  note: z.string().max(MAX.note).default('')
})
export const regularIncomePatchSchema = patchOf(regularIncomeInputSchema)
export type RegularIncomeInput = z.input<typeof regularIncomeInputSchema>
export type RegularIncomePatch = z.input<typeof regularIncomePatchSchema>

export interface RegularIncome {
  id: string
  title: string
  amount: number
  currency: Currency
  kind: IncomeKind
  day: number
  active: boolean
  startedAt: number | null
  note: string
  createdAt: number
  updatedAt: number
}

/** A regular income as it appears in a month: expected on `dueAt`, received or not. */
export interface RegularIncomeMonthRow extends RegularIncome {
  dueAt: number
  /** The income created by «Отримано» for this month (its date may lie in another month). */
  incomeId: string | null
  receivedAmount: number | null
  /** The received record's own currency (it may have been edited) and date. */
  receivedCurrency: Currency | null
  receivedAt: number | null
}

/** Noon of the day a monthly item falls on in `month` (yyyy-mm), clamped to the month's length. */
export function dueInMonth(month: string, day: number): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, Math.min(day, new Date(y, m, 0).getDate()), 12).getTime()
}

/**
 * Is a regular income expected in the month: switched on (or already received there) and not before its start
 * day. Shared by the month list and the overview count, so «N не позначено» and the list never disagree.
 */
export function regularIncomeExpected(
  r: Pick<RegularIncome, 'active' | 'startedAt' | 'day'>,
  month: string,
  received: boolean
): boolean {
  if (received) return true
  if (!r.active) return false
  if (r.startedAt === null) return true
  const start = new Date(r.startedAt)
  return (
    dueInMonth(month, r.day) >=
    new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime()
  )
}

/* ───────────── «На життя» ───────────── */

/**
 * Categories a living limit can be set for: not «Конекти» (credit purchases are no expense rows, the limit would
 * always read 0) and not «Підписки» (regular payments never count against a limit).
 */
export const LIVING_CATEGORIES = [
  'housing',
  'groceries',
  'transport',
  'health',
  'fun',
  'phone',
  'internet',
  'software',
  'hardware',
  'education',
  'taxes',
  'bank',
  'other'
] as const satisfies readonly ExpenseCategory[]
export type LivingCategory = (typeof LIVING_CATEGORIES)[number]
export const isLivingCategory = (c: string): c is LivingCategory =>
  (LIVING_CATEGORIES as readonly string[]).includes(c)

/** A monthly limit for one category in one currency; the same for every month (no history yet). */
export const livingLimitInputSchema = z.object({
  category: z.enum(LIVING_CATEGORIES),
  amount: z.number().min(0).max(10_000_000),
  currency: z.enum(CURRENCIES).default('UAH')
})
export const livingLimitPatchSchema = patchOf(livingLimitInputSchema)
export type LivingLimitInput = z.input<typeof livingLimitInputSchema>
export type LivingLimitPatch = z.input<typeof livingLimitPatchSchema>

export interface LivingLimit {
  id: string
  category: LivingCategory
  currency: Currency
  amount: number
  createdAt: number
  updatedAt: number
}

/** One limit in a month: spent in its currency, and what the same category took in other currencies. */
export interface LivingRow {
  limitId: string
  category: LivingCategory
  currency: Currency
  limit: number
  spent: number
  /** Same category in currencies without a limit of their own: shown next to it, never converted. */
  otherCurrencies: MoneyByCurrency
}

export interface LivingMonth {
  month: string
  rows: LivingRow[]
  /** Sum of the limits per currency: the monthly living budget (finance plans read it). */
  budget: MoneyByCurrency
  /** Spent against the limits per currency (only the limit's own currency). */
  spent: MoneyByCurrency
}

/** Sum of limits per currency — what «на життя» costs a month. */
export function livingBudget(
  limits: readonly Pick<LivingLimit, 'currency' | 'amount'>[]
): MoneyByCurrency {
  const out: MoneyByCurrency = {}
  for (const l of limits)
    out[l.currency] = Math.round(((out[l.currency] ?? 0) + l.amount) * 100) / 100
  return out
}

/**
 * Month spending against the limits. Expenses created by a regular payment (`subscriptionId`) never count — rent
 * paid as a regular payment would otherwise be counted twice. Categories without a limit are left out.
 */
export function livingRows(
  limits: readonly LivingLimit[],
  expenses: readonly (Pick<Expense, 'category' | 'currency' | 'amount' | 'subscriptionId'> & {
    debtId?: string | null
  })[]
): LivingRow[] {
  const r2 = (n: number): number => Math.round(n * 100) / 100
  const spent = new Map<string, number>()
  for (const e of expenses) {
    // Interest on debts is no living cost either (and its category has no limit anyway).
    if (e.subscriptionId || e.debtId) continue
    const k = `${e.category}:${e.currency}`
    spent.set(k, r2((spent.get(k) ?? 0) + e.amount))
  }
  const limited = new Set(limits.map((l) => `${l.category}:${l.currency}`))
  const order = (c: LivingCategory): number => EXPENSE_CATEGORIES.indexOf(c)
  return [...limits]
    .sort((a, b) => order(a.category) - order(b.category) || a.currency.localeCompare(b.currency))
    .map((l) => {
      const otherCurrencies: MoneyByCurrency = {}
      // The other currencies go to the first limit of the category only, so they are shown once.
      const first = limits
        .filter((x) => x.category === l.category)
        .sort((a, b) => a.currency.localeCompare(b.currency))[0]
      if (first.id === l.id)
        for (const c of CURRENCIES) {
          const v = spent.get(`${l.category}:${c}`)
          if (v && !limited.has(`${l.category}:${c}`)) otherCurrencies[c] = v
        }
      return {
        limitId: l.id,
        category: l.category,
        currency: l.currency,
        limit: l.amount,
        spent: spent.get(`${l.category}:${l.currency}`) ?? 0,
        otherCurrencies
      }
    })
}

/* ───────────── Withdrawals ───────────── */

export const withdrawalInputSchema = z.object({
  /** Platform it was withdrawn from; null = other source. */
  platformId: idSchema.nullable().default(null),
  amount: z.number().min(0).max(100_000_000),
  currency: z.enum(CURRENCIES).default('USD'),
  /** Fee charged for the withdrawal, in the source currency. */
  fee: z.number().min(0).max(100_000_000).default(0),
  /** Exchange rate source→target (1 USD = rate UAH). */
  /** 1 unit of `currency` in the received currency: GBP → UAH is ~55, so 1 000 is a generous ceiling. */
  rate: z.number().min(0).max(1000).default(1),
  receivedCurrency: z.enum(CURRENCIES).default('UAH'),
  /** Actually received; when omitted it is (amount − fee) × rate. */
  received: z.number().min(0).max(1_000_000_000).nullable().default(null),
  method: z.string().max(100).default(''),
  at: timestampSchema,
  note: z.string().max(5000).default('')
})
export const withdrawalPatchSchema = patchOf(withdrawalInputSchema)
export type WithdrawalInput = z.input<typeof withdrawalInputSchema>
export type WithdrawalPatch = z.input<typeof withdrawalPatchSchema>

export interface Withdrawal {
  id: string
  platformId: string | null
  amount: number
  currency: Currency
  fee: number
  rate: number
  receivedCurrency: Currency
  received: number
  method: string
  at: number
  note: string
  createdAt: number
}

/* ───────────── Income (derived) & monthly report ───────────── */

/** A paid contract payment with the platform fee applied. */
export interface IncomeRow {
  paymentId: string
  projectId: string
  projectTitle: string
  clientName: string | null
  platformId: string | null
  platformName: string | null
  gross: number
  feePercent: number
  fee: number
  net: number
  currency: Currency
  paidAt: number
}

export type MoneyByCurrency = Partial<Record<Currency, number>>

export interface MonthReport {
  month: string // yyyy-mm
  from: number
  to: number
  /** Contract payments only (platform balances and freelance goals read these three). */
  gross: MoneyByCurrency
  fees: MoneyByCurrency
  net: MoneyByCurrency
  /** Other income received this month: one-off and regular marked «Отримано». */
  otherIncome: MoneyByCurrency
  /** Everything that came in: net of contracts + other income. */
  incomeTotal: MoneyByCurrency
  expenses: MoneyByCurrency
  /** Credits purchased this month (counted as expense category "connects"). */
  creditPurchases: MoneyByCurrency
  withdrawn: MoneyByCurrency
  received: MoneyByCurrency
  withdrawalFees: MoneyByCurrency
  /** incomeTotal − expenses − creditPurchases − withdrawalFees (per currency). */
  profit: MoneyByCurrency
  expensesByCategory: { category: ExpenseCategory; amount: number; currency: Currency }[]
  income: IncomeRow[]
  subscriptionsDue: number
  subscriptionsPaid: number
  regularIncomeDue: number
  regularIncomeReceived: number
}

export const monthQuerySchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) })
export type MonthQuery = z.infer<typeof monthQuerySchema>

/** `finance.overview`: the month picked on the page moves the 12-month chart window when it's older. */
export const financeOverviewQuerySchema = z
  .object({ month: monthQuerySchema.shape.month.optional() })
  .optional()
export type FinanceOverviewQuery = z.infer<typeof financeOverviewQuerySchema>

export interface FinanceOverview {
  /** 12 months, oldest first: the last 12, or the 12 ending with the requested older month. */
  months: {
    month: string
    /** Contracts only. */
    net: MoneyByCurrency
    /** Contracts net + other income. */
    income: MoneyByCurrency
    expenses: MoneyByCurrency
    profit: MoneyByCurrency
  }[]
  /** Net earned on each platform minus withdrawals from it = still on the platform. */
  platformBalances: { platformId: string; name: string; currency: Currency; balance: number }[]
  monthlySubscriptions: MoneyByCurrency
}

/* ───────────── Rate calculator ───────────── */

export const rateCalcSchema = z.object({
  /** Desired money on hand per month, after everything. */
  targetNet: z.number().min(0).max(10_000_000),
  hoursPerWeek: z.number().min(1).max(100),
  /** Share of working time that is billable (rest = proposals, calls, learning). */
  billableShare: z.number().min(5).max(100),
  feePercent: z.number().min(0).max(100),
  withdrawalFeePercent: z.number().min(0).max(100).default(0),
  /** Taxes as % of what is received. */
  taxPercent: z.number().min(0).max(100).default(0),
  /** Monthly expenses to cover (subscriptions, connects…). */
  monthlyExpenses: z.number().min(0).max(10_000_000).default(0),
  vacationWeeks: z.number().min(0).max(30).default(4)
})
export type RateCalcInput = z.infer<typeof rateCalcSchema>
export interface RateCalcResult {
  billableHoursPerMonth: number
  grossNeeded: number
  hourlyRate: number
  /** For fixed projects: price for N estimated hours. */
  breakdown: { label: string; amount: number }[]
}

/** Pure rate calculator — shared so the renderer can compute instantly. */
export function calculateRate(i: RateCalcInput): RateCalcResult {
  const workingWeeks = Math.max(1, 52 - i.vacationWeeks)
  const billableHoursPerMonth = (i.hoursPerWeek * (i.billableShare / 100) * workingWeeks) / 12
  const keepAfterTax = 1 - i.taxPercent / 100
  const keepAfterWithdraw = 1 - i.withdrawalFeePercent / 100
  const keepAfterFee = 1 - i.feePercent / 100
  const neededOnHand = i.targetNet + i.monthlyExpenses
  const beforeTax = neededOnHand / Math.max(0.01, keepAfterTax)
  const beforeWithdraw = beforeTax / Math.max(0.01, keepAfterWithdraw)
  const grossNeeded = beforeWithdraw / Math.max(0.01, keepAfterFee)
  const hourlyRate = grossNeeded / Math.max(1, billableHoursPerMonth)
  const r = (n: number): number => Math.round(n * 100) / 100
  return {
    billableHoursPerMonth: r(billableHoursPerMonth),
    grossNeeded: r(grossNeeded),
    hourlyRate: r(hourlyRate),
    breakdown: [
      { label: 'На руки', amount: r(i.targetNet) },
      { label: 'Витрати', amount: r(i.monthlyExpenses) },
      { label: 'Податки', amount: r(beforeTax - neededOnHand) },
      { label: 'Виплата', amount: r(beforeWithdraw - beforeTax) },
      { label: 'Комісія платформи', amount: r(grossNeeded - beforeWithdraw) }
    ]
  }
}
