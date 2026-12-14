/** «На життя»: monthly limits per category. */

import { z } from 'zod'
import { patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from './expenses'
import type { MoneyByCurrency } from './report'
import type { RowInBase } from './convert'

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
  /**
   * Same category in currencies without a limit of their own, not counted in `spent`: shown next to it (all of them
   * when the limit is not in the base currency; only those still without a rate when it is).
   */
  otherCurrencies: MoneyByCurrency
  /**
   * A limit in the base currency: the other currencies of its category (without a limit of their own) counted into
   * `spent` at the rate of each expense's day — by the amounts they came in. Older snapshots have none.
   */
  converted?: MoneyByCurrency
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
 * paid as a regular payment would otherwise be counted twice. Categories without a limit are left out. `base` — the
 * base currency of the sums: a limit in it also takes the category's other currencies that have no limit of their
 * own, at the rate of each expense's day (`inBase`); the limit itself stays as set.
 */
export function livingRows(
  limits: readonly LivingLimit[],
  expenses: readonly (Pick<Expense, 'category' | 'currency' | 'amount' | 'subscriptionId'> & {
    debtId?: string | null
    inBase?: RowInBase
  })[],
  base?: Currency
): LivingRow[] {
  const r2 = (n: number): number => Math.round(n * 100) / 100
  const spent = new Map<string, number>()
  const limited = new Set(limits.map((l) => `${l.category}:${l.currency}`))
  // Into the category's limit in the base: amounts in the base and what they came in.
  const inBase = new Map<string, number>()
  const converted = new Map<string, MoneyByCurrency>()
  for (const e of expenses) {
    // Interest on debts is no living cost either (and its category has no limit anyway).
    if (e.subscriptionId || e.debtId) continue
    const own = `${e.category}:${e.currency}`
    const amount = e.inBase?.amount
    if (
      base &&
      !limited.has(own) &&
      limited.has(`${e.category}:${base}`) &&
      amount !== null &&
      amount !== undefined
    ) {
      inBase.set(e.category, r2((inBase.get(e.category) ?? 0) + amount))
      const was = converted.get(e.category) ?? {}
      was[e.currency] = r2((was[e.currency] ?? 0) + e.amount)
      converted.set(e.category, was)
      continue
    }
    spent.set(own, r2((spent.get(own) ?? 0) + e.amount))
  }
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
        spent: r2(
          (spent.get(`${l.category}:${l.currency}`) ?? 0) +
            (l.currency === base ? (inBase.get(l.category) ?? 0) : 0)
        ),
        otherCurrencies,
        ...(l.currency === base && converted.has(l.category)
          ? { converted: converted.get(l.category) }
          : {})
      }
    })
}
