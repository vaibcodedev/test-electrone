/** Debt kinds, input schemas, the history entries and the debt as the renderer gets it. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, patchOf, timestampSchema } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import type { MoneyByCurrency } from '../finance'

/** «Я винен» / «Мені винні». */
export const DEBT_DIRECTIONS = ['owe', 'owed'] as const

export type DebtDirection = (typeof DEBT_DIRECTIONS)[number]

/**
 * plain — no interest (money from a friend, maybe with a due date); card — a credit card; installment — «оплата
 * частинами» / розстрочка; other — a loan with an optional rate per month or year.
 */
export const DEBT_KINDS = ['plain', 'card', 'installment', 'other'] as const

export type DebtKind = (typeof DEBT_KINDS)[number]

/** The kind's name in the interface (and in what a finance plan explanation sends to AI). */
export const DEBT_KIND_LABEL: Record<DebtKind, string> = {
  plain: 'Без відсотків',
  card: 'Кредитка',
  installment: 'Розстрочка',
  other: 'Позика під відсоток'
}

/** Kinds that make sense for money owed to me: a friend's debt, or a loan I gave with a rate. */
export const OWED_KINDS = ['plain', 'other'] as const satisfies readonly DebtKind[]

export const RATE_PERIODS = ['month', 'year'] as const

export type RatePeriod = (typeof RATE_PERIODS)[number]

/** Ceiling of any debt sum: the same as an expense or income. */
export const DEBT_AMOUNT_MAX = 100_000_000

const money = z.number().min(0).max(DEBT_AMOUNT_MAX)

export const debtInputSchema = z.object({
  /** Who: the bank and card, the friend, the client who owes me. */
  title: z.string().trim().min(1).max(MAX.title),
  direction: z.enum(DEBT_DIRECTIONS).default('owe'),
  kind: z.enum(DEBT_KINDS).default('plain'),
  currency: z.enum(CURRENCIES).default('UAH'),
  /** The balance on `startAt` — what the bank (or the person) says now. */
  startBalance: money,
  startAt: timestampSchema,
  /** Repay by this day (a friend's debt, a loan's end). */
  dueAt: timestampSchema.nullable().default(null),
  /** Monthly payment: the minimum (card, loan) or the installment payment (installment, incl. its fee). */
  minPayment: money.nullable().default(null),
  /** Card: the minimum payment as % of the balance (the bigger of it and `minPayment`). */
  minPercent: z.number().min(0).max(100).nullable().default(null),
  /** Day of month the payment is due (1–31, clamped to the month's length). */
  payDay: z.number().int().min(1).max(31).nullable().default(null),
  /** Interest rate, %: per `ratePeriod`. Card and other loans; empty — none. */
  rate: z.number().min(0).max(1000).nullable().default(null),
  ratePeriod: z.enum(RATE_PERIODS).default('year'),
  /** Card: the grace period ends on this day — repaid in full by then, no interest. */
  graceUntil: timestampSchema.nullable().default(null),
  /** Installment: payments left on `startAt`. */
  paymentsLeft: z.number().int().min(1).max(600).nullable().default(null),
  /** Installment: the monthly commission (part of the payment, an expense). */
  monthlyFee: money.nullable().default(null),
  /** Installment: early repayment stops the commission (otherwise it is due for every scheduled month). */
  feeStopsEarly: z.boolean().default(false),
  /**
   * The monthly payment of the month of `startAt` was made before it and is inside `startBalance` (a debt entered after
   * paying): that month asks for no payment again. Off by default — an unanswered question never hides a payment due.
   */
  startPaid: z.boolean().default(false),
  note: z.string().max(MAX.note).default('')
})

export const debtPatchSchema = patchOf(debtInputSchema)

export type DebtInput = z.input<typeof debtInputSchema>

export type DebtPatch = z.input<typeof debtPatchSchema>

export type DebtFields = z.output<typeof debtInputSchema>

/** Which fields each kind shows (the form, the view): the rest stay stored but are ignored by the estimates. */
export const DEBT_KIND_FIELDS: Record<DebtKind, readonly (keyof DebtFields)[]> = {
  plain: ['dueAt', 'minPayment'],
  card: ['rate', 'ratePeriod', 'minPayment', 'minPercent', 'payDay', 'graceUntil'],
  installment: ['minPayment', 'paymentsLeft', 'monthlyFee', 'feeStopsEarly', 'payDay'],
  other: ['rate', 'ratePeriod', 'minPayment', 'payDay', 'dueAt']
}

/* ───────────── History ───────────── */

/**
 * repay — a repayment (money went back); borrow — more borrowed (a card purchase, more money lent); interest / fee —
 * a charge that raises the balance; reconcile — «Звірити залишок»: `amount` is the balance the bank shows.
 */
export const DEBT_ENTRY_KINDS = ['repay', 'borrow', 'interest', 'fee', 'reconcile'] as const

export type DebtEntryKind = (typeof DEBT_ENTRY_KINDS)[number]

export const DEBT_ENTRY_LABEL: Record<DebtEntryKind, string> = {
  repay: 'Погашення',
  borrow: 'Ще позичено',
  interest: 'Відсотки',
  fee: 'Комісія',
  reconcile: 'Звірка залишку'
}

const entryShape = {
  kind: z.enum(DEBT_ENTRY_KINDS),
  at: timestampSchema,
  /** In the debt's currency. Reconcile: the balance the bank shows (0 is fine). */
  amount: money,
  /**
   * Repay: the part of the payment that was interest or commission (an expense, doesn't lower the balance).
   * Reconcile: the part of a rise that was interest or fees (the rest — purchases, plain growth of the debt). Never more
   * than the rise above zero: the ledger clamps it, so editing earlier entries can't make it an expense of more.
   */
  charge: money.nullable().default(null),
  /** Repay: how much of another currency was spent buying the debt's currency (UAH for a USD debt). */
  spent: z.number().min(0).max(10_000_000_000).nullable().default(null),
  spentCurrency: z.enum(CURRENCIES).nullable().default(null),
  /** yyyy-mm the payment counts for (the month's required payment); null — not a monthly payment. */
  forMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .nullable()
    .default(null),
  note: z.string().max(MAX.line).default('')
}

export const debtEntryInputSchema = z.object({ debtId: idSchema, ...entryShape })

export const debtEntryPatchSchema = patchOf(z.object(entryShape))

export type DebtEntryInput = z.input<typeof debtEntryInputSchema>

export type DebtEntryPatch = z.input<typeof debtEntryPatchSchema>

export interface DebtEntry {
  id: string
  debtId: string
  kind: DebtEntryKind
  at: number
  amount: number
  charge: number | null
  spent: number | null
  spentCurrency: Currency | null
  forMonth: string | null
  note: string
  createdAt: number
  updatedAt: number
}

/** An entry with what it did to the balance (the history list). */
export interface DebtEntryRow extends DebtEntry {
  /** Change of the balance: − repaid, + borrowed or charged; reconcile — the difference to the bank's figure. */
  delta: number
  balanceAfter: number
  /** Interest or fees in this entry (an expense of the month for «Я винен»). */
  charged: number
}

/* ───────────── The debt as the renderer gets it ───────────── */

export type DebtStatus = 'open' | 'closed' | 'overpaid'

export interface Debt extends DebtFields {
  id: string
  createdAt: number
  updatedAt: number
  /** Derived: start balance + entries. Negative — overpaid (the other side owes back). */
  balance: number
  status: DebtStatus
  /** When it reached 0 (the last time); null while open. */
  closedAt: number | null
  entryCount: number
  /** Interest and fees charged so far (entries only, the start balance is not split). */
  charged: number
  /** The month's required payment (≈, `requiredPayment`); null — no monthly payment. */
  required: number | null
  /** Repaid this month (entries marked for this month). */
  paidThisMonth: number
  /** This month's payment was made before «Станом на» (`startPaid` in the debt's first month): nothing left to pay. */
  paidByStart: boolean
  /**
   * Next payment day (payDay) or the due date; null — none. A missed term (`overdue`) comes first: the list sorts
   * by it and «Найближчий платіж» shows it.
   */
  nextDueAt: number | null
  /** The earliest missed term — a payment day or «повернути до» whose day is over, not paid (`debtOverdue`). */
  overdue: { at: number; what: 'payment' | 'due' } | null
}

export const debtListQuerySchema = z.object({
  direction: z.enum(DEBT_DIRECTIONS).optional(),
  /** open (default) — not repaid yet; closed — repaid; all. */
  status: z.enum(['open', 'closed', 'all']).optional(),
  search: z.string().max(200).optional(),
  limit: z.number().int().min(1).max(1000).optional(),
  offset: z.number().int().min(0).max(10_000_000).optional()
})

export type DebtListQuery = z.input<typeof debtListQuerySchema>

/** Totals of open debts per direction and currency, the nearest payment — the page head and the overview card. */
export interface DebtSummary {
  /** Open debts at all (any direction): the overview card shows only then. */
  count: number
  owe: MoneyByCurrency
  owed: MoneyByCurrency
  /** Required payments this month that aren't paid yet, per currency («Я винен»). */
  dueThisMonth: MoneyByCurrency
  /** The nearest payment or due date of an open «Я винен» debt. */
  next: {
    id: string
    title: string
    at: number
    amount: number | null
    currency: Currency
    /** The term has passed and isn't paid («Прострочено»). */
    overdue: boolean
  } | null
  closedCount: number
}
