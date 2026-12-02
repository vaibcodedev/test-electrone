/** Other income: one-off and regular. */

import { z } from 'zod'
import { MAX } from '../limits'
import { timestampSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'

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
