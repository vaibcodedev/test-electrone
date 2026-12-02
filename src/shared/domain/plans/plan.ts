/** Plans and «Відкласти» contributions. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, patchOf, timestampSchema } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import { addMonths } from './months'

export const PLAN_KINDS = ['save', 'payoff', 'cushion'] as const

export type PlanKind = (typeof PLAN_KINDS)[number]

export const PLAN_KIND_LABEL: Record<PlanKind, string> = {
  save: 'Відкласти суму',
  payoff: 'Закрити борги',
  cushion: 'Подушка'
}

/** Where a payoff plan sends extra money first: nearest deadline (card grace end counts), highest rate, smallest balance. */
export const DEBT_ORDERS = ['deadline', 'rate', 'balance'] as const

export type DebtOrder = (typeof DEBT_ORDERS)[number]

/** How the income besides regular incomes is forecast. */
export const INCOME_MODES = ['median', 'last', 'own'] as const

export type IncomeMode = (typeof INCOME_MODES)[number]

/** Ceiling of any plan sum: the same as a debt or an expense. */
export const PLAN_AMOUNT_MAX = 100_000_000

export const CUSHION_MONTHS_MAX = 24

/** Full past months the income median looks at; fewer than `HISTORY_MIN` — only an own amount. */
export const HISTORY_MONTHS = 6

export const HISTORY_MIN = 3

/** Months a forecast looks ahead (20 years): no deadline further than that. */
export const PLAN_HORIZON = 240

/** The latest deadline a plan may have when month is the current one. */
export const latestDeadline = (month: string): string => addMonths(month, PLAN_HORIZON - 1)

export const TOO_FAR = 'Термін — не далі ніж за 20 років'

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

export const money = z.number().min(0).max(PLAN_AMOUNT_MAX)

export const planInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  kind: z.enum(PLAN_KINDS).default('save'),
  /** Save: the target; cushion: the target unless `cushionMonths`; payoff: not used (the debts are the target). */
  amount: money.nullable().default(null),
  currency: z.enum(CURRENCIES).default('UAH'),
  /** The last month that still counts (yyyy-mm). */
  deadline: monthSchema,
  /** The first month money goes to it (yyyy-mm); a past one counts from the current month. */
  startMonth: monthSchema,
  /**
   * Already put aside for this goal (the person decides how much of their balances it is), as of `savedAt`: «Відкласти»
   * adds to it, a payoff plan's debt payments after it are taken from it. Payoff: money for the chosen debts — it goes
   * into them in the plan's first month and to no other plan.
   */
  saved: money.default(0),
  /**
   * The currency `saved` is in: kept when the plan's kind or currency changes (the amount is converted at the rates,
   * never read in another currency). null — the target's currency (main stores it on every write).
   */
  savedCurrency: z.enum(CURRENCIES).nullable().default(null),
  /** Cushion: N months of mandatory spending instead of an amount. */
  cushionMonths: z.number().int().min(1).max(CUSHION_MONTHS_MAX).nullable().default(null),
  /** Payoff: the chosen «Я винен» debts; null — all open ones. */
  debtIds: z.array(idSchema).max(500).nullable().default(null),
  debtOrder: z.enum(DEBT_ORDERS).default('deadline'),
  note: z.string().max(MAX.note).default('')
})

export const planPatchSchema = patchOf(planInputSchema)

export type PlanInput = z.input<typeof planInputSchema>

export type PlanPatch = z.input<typeof planPatchSchema>

type PlanFields = z.output<typeof planInputSchema>

export interface Plan extends PlanFields {
  id: string
  /** Priority: 0 — first (it gets free money before the others). */
  position: number
  /**
   * When «Уже відкладено» was last stated (main stamps it whenever `saved` is written): contributions recorded after it
   * add to it, a payoff plan's debt repayments recorded after it are taken from it. null — counts everything.
   */
  savedAt?: number | null
  createdAt: number
  updatedAt: number
}

/** The currency a plan's target is counted in: a payoff plan and a cushion of N months — the base one. */
export function planCurrency(
  p: Pick<PlanFields, 'kind' | 'currency' | 'cushionMonths' | 'amount'>,
  base: Currency
): Currency {
  const months = p.kind === 'cushion' && !!p.cushionMonths && !(p.amount && p.amount > 0)
  return p.kind === 'payoff' || months ? base : p.currency
}

/* ───────────── «Відкласти»: contributions ───────────── */

/**
 * Money put aside for a save or cushion plan: an allocation, not an expense — it changes no balance of «Скільки є
 * зараз». A payoff plan has none: its «Внести платіж» is a repayment in the debt's own history (Борги).
 */
export const planContributionInputSchema = z.object({
  planId: idSchema,
  amount: z.number().positive().max(PLAN_AMOUNT_MAX),
  currency: z.enum(CURRENCIES).default('UAH'),
  /** The day it was put aside (never in the future). */
  at: timestampSchema,
  note: z.string().max(MAX.line).default('')
})

export const planContributionPatchSchema = patchOf(
  planContributionInputSchema.omit({ planId: true })
)

export type PlanContributionInput = z.input<typeof planContributionInputSchema>

export type PlanContributionPatch = z.input<typeof planContributionPatchSchema>

export interface PlanContribution {
  id: string
  planId: string
  amount: number
  currency: Currency
  at: number
  note: string
  createdAt: number
  updatedAt: number
}

export const planListQuerySchema = z.object({
  limit: z.number().int().min(1).max(1000).optional(),
  offset: z.number().int().min(0).max(10_000_000).optional()
})

export type PlanListQuery = z.input<typeof planListQuerySchema>

/** What makes a plan impossible to compute, in words for the form and the server; null — fine. */
export function planProblem(
  p: Pick<PlanFields, 'kind' | 'amount' | 'cushionMonths' | 'startMonth' | 'deadline' | 'debtIds'>
): string | null {
  if (p.startMonth > p.deadline) return 'Початок не може бути пізніше за термін'
  if (p.kind === 'save' && !(p.amount && p.amount > 0)) return 'Вкажіть суму більше 0'
  if (p.kind === 'cushion' && !(p.amount && p.amount > 0) && !p.cushionMonths)
    return 'Вкажіть суму або кількість місяців'
  if (p.kind === 'payoff' && p.debtIds !== null && p.debtIds.length === 0)
    return 'Оберіть хоча б один борг'
  return null
}
