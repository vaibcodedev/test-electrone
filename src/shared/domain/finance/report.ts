/** Withdrawals, derived income, the monthly report and the rate calculator. */

import { z } from 'zod'
import { idSchema, monthKeySchema, timestampSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import type { ExpenseCategory } from './expenses'
import type { BaseMoney, RowInBase } from './convert'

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
  /** The stage's net in the base currency at the rate of the day it was paid (none — it is in the base itself). */
  inBase?: RowInBase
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
  /**
   * Marked plus still to mark: an unmarked one counts only once its day has come (and, for a payment, only one I pay),
   * so `due − paid` is «N платежів не позначено» without what is still ahead.
   */
  subscriptionsDue: number
  subscriptionsPaid: number
  /** The same for regular incomes: `due − received` is «N доходів ще не позначено». */
  regularIncomeDue: number
  regularIncomeReceived: number
  /** The same month as one number per tile, in the base currency (convert.ts). */
  inBase: MonthInBase
}

/**
 * A month in the base currency: every amount at the rate of its own day (convert.ts), the breakdown by currency under
 * each number, amounts still without a rate apart («курс уточнюється»).
 */
export interface MonthInBase {
  base: Currency
  /** «Отримано»: contracts before the platform fee and other income. */
  received: BaseMoney
  fees: BaseMoney
  /** «На руки»: contracts after the fee and other income. */
  income: BaseMoney
  /** «Витрати»: expenses, connects and withdrawal fees — one rule with the chart and «Підсумки тижня». */
  spent: BaseMoney
  /** income − spent. */
  profit: BaseMoney
  /** «Витрати за категоріями» (connects included), biggest first. */
  byCategory: { category: ExpenseCategory; money: BaseMoney }[]
}

export const monthQuerySchema = z.object({ month: monthKeySchema })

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
    /** The same three in the base currency (expenses — with connects and withdrawal fees). */
    inBase: { income: BaseMoney; spent: BaseMoney; profit: BaseMoney }
  }[]
  /** Net earned on each platform minus withdrawals from it = still on the platform. */
  platformBalances: { platformId: string; name: string; currency: Currency; balance: number }[]
  monthlySubscriptions: MoneyByCurrency
}

/* ───────────── Rate calculator ───────────── */

/** A fee or tax of the calculator: under 100 %, or the rate needed is infinite. */
export const RATE_PERCENT_MAX = 99

export const rateCalcSchema = z.object({
  /** Desired money on hand per month, after everything. */
  targetNet: z.number().min(0).max(10_000_000),
  hoursPerWeek: z.number().min(1).max(100),
  /** Share of working time that is billable (rest = proposals, calls, learning). */
  billableShare: z.number().min(5).max(100),
  /** Up to 99 %: at 100 % nothing is left, and no rate would ever be enough. */
  feePercent: z.number().min(0).max(RATE_PERCENT_MAX),
  withdrawalFeePercent: z.number().min(0).max(RATE_PERCENT_MAX).default(0),
  /** Taxes as % of what is received. */
  taxPercent: z.number().min(0).max(RATE_PERCENT_MAX).default(0),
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
  // A stored 100 % (an older version allowed it) counts as 99: never a ×100 jump from a 1 % remainder floor.
  const keep = (p: number): number => 1 - Math.min(RATE_PERCENT_MAX, Math.max(0, p)) / 100
  const neededOnHand = i.targetNet + i.monthlyExpenses
  const beforeTax = neededOnHand / keep(i.taxPercent)
  const beforeWithdraw = beforeTax / keep(i.withdrawalFeePercent)
  const grossNeeded = beforeWithdraw / keep(i.feePercent)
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
