/** Ledger: the one source of the balance; charges, overpayments. */

import { type Currency } from '../crm'
import { CENT, r2 } from './cents'
import {
  DEBT_KIND_FIELDS,
  type Debt,
  type DebtDirection,
  type DebtEntry,
  type DebtEntryKind,
  type DebtFields,
  type DebtStatus
} from './schemas'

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
