/**
 * Фінанси › Фінплани: budget plans — save an amount by a month, pay off debts by a month, a cushion. A plan stores only
 * what the person asked for; every number of the answer is computed (`plan-engine.ts`, pure and shared), never stored
 * and never produced by AI. The assumptions every plan shares (income forecast mode, safety margin, other spending,
 * exchange rates, money in hand for the rest of the month) live in one settings row; «Скільки є зараз» balances are a
 * plain list that is never counted toward a plan by itself.
 */
import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, patchOf, timestampSchema } from './common'
import { CURRENCIES, type Currency } from './crm'
import type { DebtTerms } from './debt-estimates'
import type { ExpenseCategory, MoneyByCurrency, SubscriptionPeriod } from './finance'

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
const money = z.number().min(0).max(PLAN_AMOUNT_MAX)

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

/* ───────────── Shared assumptions ───────────── */

/** 1 unit of a foreign currency in the base currency: GBP → UAH is ~55, so 1 000 is a generous ceiling. */
const rateSchema = z.number().min(0.0001).max(1000)

export const planRateSchema = z.object({
  currency: z.enum(CURRENCIES),
  /** Selling the foreign currency (income in it → base). */
  sell: rateSchema.nullable().default(null),
  /** Buying it with the base currency (a debt or a payment in it). */
  buy: rateSchema.nullable().default(null)
})
export type PlanRate = z.output<typeof planRateSchema>

export const planSettingsSchema = z.object({
  /** The currency plans are counted in (the person's main money). */
  baseCurrency: z.enum(CURRENCIES).default('UAH'),
  incomeMode: z.enum(INCOME_MODES).default('median'),
  /** «Своя сума»: income per month besides regular incomes, in the base currency. */
  incomeOwn: money.nullable().default(null),
  /**
   * Safety margin per month (base currency): a reserve, not a bill — it takes only what would go to the plans, never
   * makes or deepens a shortfall; the current month takes its share of the days left.
   */
  margin: money.default(0),
  rates: z.array(planRateSchema).max(CURRENCIES.length).default([]),
  /** Spending per month that no regular payment, living limit or debt covers (connects, hardware), per currency. */
  otherSpending: z
    .array(z.object({ currency: z.enum(CURRENCIES), amount: money }))
    .max(CURRENCIES.length)
    .default([]),
  /**
   * «Гроші на витрати до кінця місяця», per currency: money in hand for what the current month still needs (unpaid
   * payments, the rest of the limits, debt payments). It covers only that month's shortfall and never goes to a plan;
   * it counts only in `inHandMonth`, the month it was set in (main stamps it).
   */
  inHand: z
    .array(z.object({ currency: z.enum(CURRENCIES), amount: money }))
    .max(CURRENCIES.length)
    .default([]),
  inHandMonth: monthSchema.nullable().default(null),
  /** When `inHand` was set (main stamps it): contributions recorded after it come off that money. null — all of them. */
  inHandAt: z.number().nullable().default(null)
})
export const planSettingsPatchSchema = patchOf(planSettingsSchema)
export type PlanSettings = z.output<typeof planSettingsSchema>
export type PlanSettingsPatch = z.input<typeof planSettingsPatchSchema>

export const DEFAULT_PLAN_SETTINGS: PlanSettings = planSettingsSchema.parse({})

/** «Гроші на витрати до кінця місяця» that still count in `month`: none once the month they were set in is over. */
export function inHandOf(
  s: Pick<PlanSettings, 'inHand' | 'inHandMonth'>,
  month: string
): { currency: Currency; amount: number }[] {
  return s.inHandMonth === month ? s.inHand.filter((h) => h.amount > 0) : []
}

/* ───────────── «Скільки є зараз» ───────────── */

export const cashBalanceInputSchema = z.object({
  /** Where the money is: a card, cash, a deposit. */
  name: z.string().trim().min(1).max(MAX.label),
  amount: money,
  currency: z.enum(CURRENCIES).default('UAH')
})
export const cashBalancePatchSchema = patchOf(cashBalanceInputSchema)
export type CashBalanceInput = z.input<typeof cashBalanceInputSchema>
export type CashBalancePatch = z.input<typeof cashBalancePatchSchema>

export interface CashBalance {
  id: string
  name: string
  amount: number
  currency: Currency
  createdAt: number
  /** When the amount was last set: the date the person sees next to it. */
  updatedAt: number
}

/* ───────────── What main hands to the engine ───────────── */

/** An open «Я винен» debt with its terms on today's balance. */
export interface PlanDebt extends DebtTerms {
  id: string
  title: string
  currency: Currency
  /** Repay by this day (plain and other loans); null — none. */
  dueAt: number | null
  /** This month's required payment (≈, on the balance the month started from); null — none. */
  required: number | null
  /**
   * Repaid for this month already. A debt entered after this month's payment with «уже сплачено» counts its required
   * payment here (it is inside the entered balance).
   */
  paidThisMonth: number
  /** This month's payment is inside the start balance (`startPaid`): `paidThisMonth` counts it without a record. */
  paidByStart?: boolean
}

export interface PlanContext {
  now: number
  /** The current month (yyyy-mm). */
  month: string
  settings: PlanSettings
  /** Active regular incomes (salary…): added month by month as they are, never inside the median. */
  regularIncomes: {
    id: string
    title: string
    amount: number
    currency: Currency
    day: number
    active: boolean
    startedAt: number | null
  }[]
  /**
   * Full past months (oldest first, up to `HISTORY_MONTHS`, not before the first income ever recorded): income that is
   * not a regular income — contract payments net of the platform fee, and one-off incomes.
   */
  incomeHistory: { month: string; contracts: MoneyByCurrency; oneOff: MoneyByCurrency }[]
  /** Average withdrawal fee per currency over 12 months (fee ÷ amount): contract money reaches the card without it. */
  withdrawalFees: { currency: Currency; share: number }[]
  /** The latest withdrawal of a currency into the base one: the selling rate's default. */
  lastRates: { currency: Currency; rate: number; at: number }[]
  /** Active regular payments I pay myself (a client-paid one never counts). */
  regularPayments: {
    id: string
    title: string
    amount: number
    currency: Currency
    period: SubscriptionPeriod
    essential: boolean
    startedAt: number | null
  }[]
  livingLimits: { id: string; category: ExpenseCategory; currency: Currency; amount: number }[]
  /** Spent against each limit in the last full months (oldest first, up to 3, not before the first expense). */
  livingHistory: {
    month: string
    spent: { category: ExpenseCategory; currency: Currency; amount: number }[]
  }[]
  /**
   * The last full months (oldest first, up to 6, not before the first expense): spending no regular payment, living
   * limit or debt covers — one-off expenses outside the limited categories and connects bought.
   */
  otherHistory: {
    month: string
    spent: { category: ExpenseCategory; currency: Currency; amount: number }[]
  }[]
  debts: PlanDebt[]
  /** «Мені винні»: never counted as income, shown as a possible extra. */
  owed: { id: string; title: string; balance: number; currency: Currency; dueAt: number | null }[]
  balances: CashBalance[]
  /**
   * The current month so far: only what is still ahead of it counts (money already received and not spent is
   * «Гроші на витрати до кінця місяця» for what the month still needs, or a plan's «Уже відкладено»). Regular incomes
   * marked «Отримано», regular payments marked paid, and what was spent against each living limit.
   */
  current: {
    receivedRegular: string[]
    paidRegular: string[]
    livingSpent: { category: ExpenseCategory; currency: Currency; amount: number }[]
  }
  /** Every live plan, by priority. */
  plans: Plan[]
  /** «Відкласти» of every live plan (oldest first). Optional: a context from an older build has none. */
  contributions?: PlanContribution[]
  /**
   * Repayments of «Я винен» debts (open, closed or in the trash: money paid is gone either way) recorded since the
   * earliest payoff plan — they are taken from its «Уже відкладено» and shown as its history.
   */
  repayments?: PlanRepayment[]
}

/** One repayment of a «Я винен» debt, as payoff plans read it. */
export interface PlanRepayment {
  id: string
  debtId: string
  debtTitle: string
  /** The debt's currency (the amount is in it). */
  currency: Currency
  at: number
  amount: number
  /** Interest and commission inside it. */
  charge: number | null
  /** What it cost in another currency (UAH spent on a USD payment). */
  spent: number | null
  spentCurrency: Currency | null
  /** yyyy-mm the payment counts for. */
  forMonth: string | null
  createdAt: number
  /** The debt is in the trash. */
  trashed: boolean
}

/* ───────────── Months ───────────── */

/** yyyy-mm of the local month `ts` falls in. */
export function monthOf(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** yyyy-mm shifted by `delta` months. */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Months from `a` to `b` (b − a): 2026-11 → 2027-02 is 3. */
export function monthDiff(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number)
  const [by, bm] = b.split('-').map(Number)
  return (by - ay) * 12 + (bm - am)
}

/** Last millisecond of a yyyy-mm month (local). */
export function monthEnd(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 1).getTime() - 1
}
