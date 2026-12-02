/** «На життя»: monthly limits per category. */

import { z } from 'zod'
import { patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from './expenses'
import type { MoneyByCurrency } from './report'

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
