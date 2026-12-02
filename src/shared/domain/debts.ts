/**
 * Debts (Фінанси › Борги): what I owe and what is owed to me. A debt is entered with its CURRENT balance on a date (no
 * past history needed); its history — repayments, more borrowing, interest and fees, «Звірити залишок» — lives in
 * `debt_entries`, and the balance is always derived from the start balance + the entries (`debtLedger`), never stored.
 *
 * Money rules: borrowed money is no income, repaying the principal is no expense, money returned to me is no income.
 * Only interest and fees on my debts are expenses — derived from the entries (`debtCharges`), counted once in the
 * month totals; they never become rows of `expenses` that could be edited or deleted elsewhere.
 * Each debt keeps its own currency; sums are per currency, never converted.
 */
import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, patchOf, timestampSchema } from './common'
import { CURRENCIES, type Currency } from './crm'
import type { MoneyByCurrency } from './finance'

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
type DebtFields = z.output<typeof debtInputSchema>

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
  /** Next payment day (payDay) or the due date; null — none. */
  nextDueAt: number | null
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
  next: { id: string; title: string; at: number; amount: number | null; currency: Currency } | null
  closedCount: number
}

/* ───────────── Ledger: the one source of the balance ───────────── */

export const r2 = (n: number): number => Math.round(n * 100) / 100
/** Below a cent the balance is 0: float sums of kopecks never leave «0,00 залишилось» open. */
export const CENT = 0.005

type LedgerInput = Pick<DebtEntry, 'id' | 'kind' | 'at' | 'amount' | 'charge' | 'createdAt'>

/** Entries in the order they apply: by date, then by when they were written (two on one day). */
export function ledgerOrder<T extends LedgerInput>(entries: readonly T[]): T[] {
  return [...entries].sort(
    (a, b) => a.at - b.at || a.createdAt - b.createdAt || a.id.localeCompare(b.id)
  )
}

/**
 * Walks the history from the start balance. A reconcile stores the bank's figure, not a difference: fixing an earlier
 * entry never moves the balance after a reconcile away from what the bank said — the difference moves instead.
 * `charged` — interest and fees: the charge entries, the `charge` part of a repayment, a reconcile that raised the
 * balance. A reconcile that lowered it is a correction (neither income nor expense).
 */
export function debtLedger<T extends LedgerInput>(
  startBalance: number,
  entries: readonly T[]
): { rows: (T & { delta: number; balanceAfter: number; charged: number })[]; balance: number } {
  let balance = r2(startBalance)
  const rows = ledgerOrder(entries).map((e) => {
    let delta: number
    let charged = 0
    switch (e.kind) {
      case 'repay':
        charged = Math.min(e.charge ?? 0, e.amount)
        delta = -(e.amount - charged)
        break
      case 'borrow':
        delta = e.amount
        break
      case 'interest':
      case 'fee':
        delta = e.amount
        charged = e.amount
        break
      case 'reconcile': {
        delta = r2(e.amount - balance)
        // Only the rise above zero can be interest: an overpayment going back to 0 is no cost. Without a stated part
        // (rows from before it was asked) nothing is an expense.
        const rise = Math.max(0, r2(e.amount - Math.max(0, balance)))
        charged = Math.min(Math.max(0, e.charge ?? 0), rise)
        break
      }
    }
    balance = r2(balance + delta)
    return { ...e, delta: r2(delta), balanceAfter: balance, charged: r2(charged) }
  })
  return { rows, balance }
}

/** This month's required payment still to pay; null — the debt has no monthly payment. */
export function dueLeft(
  d: Pick<Debt, 'required' | 'paidThisMonth' | 'paidByStart'>
): number | null {
  if (d.required === null) return null
  return d.paidByStart ? 0 : Math.max(0, r2(d.required - d.paidThisMonth))
}

export function debtStatus(balance: number): DebtStatus {
  return balance > CENT ? 'open' : balance < -CENT ? 'overpaid' : 'closed'
}

/**
 * The last time the balance went from above 0 to 0 or below, while it is still there; null — open. A debt entered
 * with 0 is closed from its start.
 */
export function closedAtOf(
  startBalance: number,
  startAt: number,
  rows: readonly { at: number; balanceAfter: number }[]
): number | null {
  let prev = startBalance
  let closed: number | null = startBalance > CENT ? null : startAt
  for (const r of rows) {
    if (prev > CENT && r.balanceAfter <= CENT) closed = r.at
    if (r.balanceAfter > CENT) closed = null
    prev = r.balanceAfter
  }
  return closed
}

/** An interest or fee of «Я винен» as the month totals see it: a read-only expense of category «interest». */
export interface DebtCharge {
  entryId: string
  debtId: string
  debtTitle: string
  kind: DebtEntryKind
  amount: number
  currency: Currency
  at: number
}

/** The charges of one debt (only «Я винен»: interest a person pays me is no expense, and no income in this stage). */
export function debtCharges(
  debt: {
    id: string
    title: string
    direction: DebtDirection
    currency: Currency
    startBalance: number
  },
  entries: readonly LedgerInput[]
): DebtCharge[] {
  if (debt.direction !== 'owe') return []
  return debtLedger(debt.startBalance, entries)
    .rows.filter((r) => r.charged > 0)
    .map((r) => ({
      entryId: r.id,
      debtId: debt.id,
      debtTitle: debt.title,
      kind: r.kind,
      amount: r.charged,
      currency: debt.currency,
      at: r.at
    }))
}

/** How much each repayment is over the balance right before it (only those over it). */
export function overpaidRepays<T extends LedgerInput>(
  startBalance: number,
  entries: readonly T[]
): Map<string, number> {
  const out = new Map<string, number>()
  let before = r2(startBalance)
  for (const r of debtLedger(startBalance, entries).rows) {
    if (r.kind === 'repay') {
      const over = r2(-r.delta - Math.max(0, before))
      if (over > CENT) out.set(r.id, over)
    }
    before = r.balanceAfter
  }
  return out
}

/**
 * A change of the history (or of the start balance) that makes some repayment bigger than the balance before it — a new
 * overpayment or a bigger one. null — nothing new; otherwise the repayment and how much more it is over now. An
 * overpayment that was already there and only stays is no news: it was chosen explicitly when it appeared.
 */
export function newOverpayment(
  before: ReadonlyMap<string, number>,
  after: ReadonlyMap<string, number>
): { id: string; over: number } | null {
  let worst: { id: string; over: number } | null = null
  for (const [id, over] of after) {
    const more = r2(over - (before.get(id) ?? 0))
    if (more > CENT && (!worst || more > worst.over)) worst = { id, over: more }
  }
  return worst
}

/** Local midnight of the day `ts` falls on. */
export function dayStart(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** An entry may not be dated before the day the debt is counted from: that balance already includes it. */
export const BEFORE_START_ERROR =
  'Дата раніше, ніж «Станом на» цього боргу: залишок на той день уже враховує все, що було до нього. Змініть дату запису або «Станом на».'

/** A stored field the current kind doesn't use (a due date kept from «Без відсотків» on a card) counts as empty. */
export function kindField<T extends Pick<DebtFields, 'kind'>, K extends keyof T & keyof DebtFields>(
  d: T,
  field: K
): T[K] | null {
  return (DEBT_KIND_FIELDS[d.kind] as readonly string[]).includes(field as string) ? d[field] : null
}

/**
 * Checks a repayment against the balance right before it (by date). `null` — fits; a number — how much it is over the
 * balance: the person must choose explicitly (close the debt with the balance, or keep the overpayment).
 */
export function repayOverBalance<T extends LedgerInput>(
  startBalance: number,
  entries: readonly T[],
  entryId: string
): number | null {
  const { rows } = debtLedger(startBalance, entries)
  const i = rows.findIndex((r) => r.id === entryId)
  if (i < 0 || rows[i].kind !== 'repay') return null
  const before = i === 0 ? r2(startBalance) : rows[i - 1].balanceAfter
  const over = r2(-rows[i].delta - Math.max(0, before))
  return over > CENT ? over : null
}
