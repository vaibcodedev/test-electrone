/** Other income: one-off and regular. */

import { z } from 'zod'
import { MAX } from '../limits'
import { timestampSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import type { RowInBase } from './convert'
import { MAX_EVERY_WEEKS, REGULAR_PERIODS, type RegularPeriod } from './regular-schedule'

/* ───────────── Other income ───────────── */

export const INCOME_KINDS = ['salary', 'side', 'gift', 'sale', 'other'] as const

export type IncomeKind = (typeof INCOME_KINDS)[number]

/** The kind's name in the interface. */
export const INCOME_KIND_LABEL: Record<IncomeKind, string> = {
  salary: 'Зарплата',
  side: 'Підробіток',
  gift: 'Подарунок',
  sale: 'Продаж',
  other: 'Інше'
}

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
  /** The occurrence it was received for: yyyy-mm (monthly) or the scheduled yyyy-mm-dd (weekly, daily). */
  regularKey: string | null
  note: string
  createdAt: number
  updatedAt: number
  /** In the base currency at the rate of its day (none — it is in the base itself). */
  inBase?: RowInBase
}

/**
 * A regular income (salary; twice a month = two of them; a weekly or daily pay): expected on each of its occurrences,
 * counted once received.
 */
export const regularIncomeInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  amount: z.number().min(0).max(100_000_000),
  currency: z.enum(CURRENCIES).default('UAH'),
  kind: z.enum(INCOME_KINDS).default('salary'),
  period: z.enum(REGULAR_PERIODS).default('month'),
  /** Day of month it comes (1–31, clamped to the month's length): a monthly one. */
  day: z.number().int().min(1).max(31).default(1),
  /** Date.getDay() it comes on: a weekly one. */
  weekday: z.number().int().min(0).max(6).default(1),
  /** Every N weeks: a weekly one. */
  everyWeeks: z.number().int().min(1).max(MAX_EVERY_WEEKS).default(1),
  /** Mon–Fri only: a daily one. */
  weekdaysOnly: z.boolean().default(false),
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
  period: RegularPeriod
  day: number
  weekday: number
  everyWeeks: number
  weekdaysOnly: boolean
  active: boolean
  startedAt: number | null
  note: string
  createdAt: number
  updatedAt: number
}

/** One occurrence of a regular income in a month: expected on `dueAt`, received or not. */
export interface RegularIncomeMonthRow extends RegularIncome {
  /** The occurrence: yyyy-mm (monthly) or yyyy-mm-dd (weekly, daily) — what «Отримано» is marked for. */
  key: string
  dueAt: number
  /** The income created by «Отримано» for this occurrence (its date may lie in another month). */
  incomeId: string | null
  receivedAmount: number | null
  /** The received record's own currency (it may have been edited) and date. */
  receivedCurrency: Currency | null
  receivedAt: number | null
}
