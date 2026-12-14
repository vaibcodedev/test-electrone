/** Expense categories and one-off expenses. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, timestampSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import type { RowInBase } from './convert'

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
  /** yyyy-mm a regular payment was marked paid for — not its date: the date may be moved to another month. */
  regularMonth: string | null
  /**
   * Interest or a fee of a debt («Я винен»): a read-only row derived from the debt's history (its id is the entry's
   * id). It is changed in Борги only; Витрати can't edit or delete it.
   */
  debtId: string | null
  note: string
  createdAt: number
  /** In the base currency at the rate of its day (none — it is in the base itself). */
  inBase?: RowInBase
}
