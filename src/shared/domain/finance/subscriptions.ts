/** Regular payments (`subscriptions` in code). */

import { z } from 'zod'
import { MAX } from '../limits'
import { timestampSchema, urlSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import { EXPENSE_INPUT_CATEGORIES, type ExpenseInputCategory } from './expenses'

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
