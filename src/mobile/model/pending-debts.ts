/**
 * Debts and plans with the phone's entries counted (pending-money.ts): a repayment lowers the debt's balance by its sum
 * as Vault's history does (a phone repayment has no commission part), this month's one also what is left to pay this
 * month; more borrowed or interest raises it; a new debt joins the totals; money put aside in the plan's currency joins
 * what is saved. Everything Vault
 * works out from terms (a new debt's monthly payment, a plan's forecast) waits for Vault: marked, not guessed.
 */
import { CENT, debtStatus, r2 } from '@shared/domain/debts'
import type { PhoneOp, SectionData } from '@shared/domain/phone'
import { monthOf } from '@shared/domain/plans/months'
import type { PendingOp } from './pending-money'

type Debts = SectionData<'debts'>
type Debt = Debts['items'][number]
type Summary = Debts['summary']
type Plans = SectionData<'plans'>

const plus = (m: Record<string, number>, currency: string, n: number): Record<string, number> => ({
  ...m,
  [currency]: r2((m[currency] ?? 0) + n)
})

/** Fields that change only what a record is called: nothing to count again. */
const NAMES = new Set(['type', 'id', 'baseUpdatedAt', 'title', 'note'])

const changesTerms = (op: PhoneOp): boolean => Object.keys(op).some((k) => !NAMES.has(k))

/** This month's payment still to pay (Vault's `dueLeft`), only of an open debt I owe. */
const leftOf = (d: Debt): number =>
  d.status === 'open' && d.direction === 'owe' && d.required !== null
    ? Math.max(0, r2(d.required - d.paidThisMonth))
    : 0

const counted = (d: Debt): { repaid: number; changed: boolean } =>
  d.pending ?? { repaid: 0, changed: false }

/** A debt's new balance in the totals: out of the open ones it was in, into the ones it is in now. */
function moveTotals(sum: Summary, before: Debt, after: Debt): Summary {
  const side = before.direction === 'owed' ? 'owed' : 'owe'
  let out = { ...sum, [side]: { ...sum[side] } }
  if (before.status === 'open')
    out = {
      ...out,
      count: out.count - 1,
      [side]: plus(out[side], before.currency, -before.balance)
    }
  if (after.status === 'open')
    out = { ...out, count: out.count + 1, [side]: plus(out[side], after.currency, after.balance) }
  const left = leftOf(after) - leftOf(before)
  if (left) out = { ...out, dueThisMonth: plus(out.dueThisMonth, after.currency, left) }
  const pending = out.pending ?? { owe: 0, owed: 0, due: 0, changed: false }
  return {
    ...out,
    pending: { ...pending, [side]: pending[side] + 1, due: pending.due + (left ? 1 : 0) }
  }
}

function repay(d: Debt, op: PhoneOp & { type: 'debt.repay' }, asOf: number): Debt {
  const balance = r2(d.balance - op.amount)
  const status = debtStatus(balance)
  const thisMonth = monthOf(op.at) === monthOf(asOf)
  const open = status === 'open'
  return {
    ...d,
    balance,
    status,
    paidThisMonth: thisMonth ? r2(d.paidThisMonth + op.amount) : d.paidThisMonth,
    required: open ? d.required : null,
    closedAt: open ? null : (d.closedAt ?? op.at),
    nextDueAt: open ? d.nextDueAt : null,
    overdue: open ? d.overdue : null,
    // A repayment of another month may change this month's payment (a share of the balance): Vault says.
    pending: {
      repaid: counted(d).repaid + 1,
      changed: counted(d).changed || (!thisMonth && open && d.required !== null)
    }
  }
}

/**
 * «Ще позичив» / «Нараховано відсотки» raise the balance by the sum (interest also what was charged); a closed debt
 * opens again. A monthly payment worked out from the balance (a card's minimum) Vault says.
 */
function addTo(d: Debt, op: PhoneOp & { type: 'debt.entry' }): Debt {
  const balance = r2(d.balance + op.amount)
  const status = debtStatus(balance)
  return {
    ...d,
    balance,
    status,
    closedAt: status === 'open' ? null : d.closedAt,
    charged: op.kind === 'interest' ? r2(d.charged + op.amount) : d.charged,
    pending: {
      repaid: counted(d).repaid + 1,
      changed: counted(d).changed || d.required !== null || d.status !== status
    }
  }
}

const markDebt = (d: Debt): Debt => ({ ...d, pending: { ...counted(d), changed: true } })

const markSummary = (sum: Summary): Summary => ({
  ...sum,
  pending: { owe: 0, owed: 0, due: 0, ...sum.pending, changed: true }
})

/** A new debt in the totals; its monthly payment (if it has one) Vault works out. */
function addDebt(sum: Summary, op: PhoneOp & { type: 'debt.create' }): Summary {
  if (debtStatus(op.startBalance) !== 'open') return sum
  const side = op.direction === 'owed' ? 'owed' : 'owe'
  const pending = sum.pending ?? { owe: 0, owed: 0, due: 0, changed: false }
  const paying =
    side === 'owe' &&
    [op.minPayment, op.minPercent, op.paymentsLeft, op.dueAt].some((x) => x !== null)
  return {
    ...sum,
    count: sum.count + 1,
    [side]: plus(sum[side], op.currency, op.startBalance),
    pending: { ...pending, [side]: pending[side] + 1, changed: pending.changed || paying }
  }
}

export function withPendingDebts(data: Debts, list: PendingOp[], asOf: number): Debts {
  const items = new Map(data.items.map((d) => [d.id, d]))
  let summary = data.summary
  for (const { op, sure } of list) {
    if (op.type === 'debt.create') {
      summary = sure ? addDebt(summary, op) : markSummary(summary)
      continue
    }
    if (op.type === 'debt.entry') {
      const d = items.get(op.debtId)
      if (!d) continue
      const after = sure ? addTo(d, op) : markDebt(d)
      items.set(op.debtId, after)
      summary = sure ? moveTotals(summary, d, after) : markSummary(summary)
      continue
    }
    if (op.type !== 'debt.repay' && op.type !== 'debt.update') continue
    const id = op.type === 'debt.repay' ? op.debtId : op.id
    const d = items.get(id)
    if (!d) continue
    if (op.type === 'debt.update') {
      if (!changesTerms(op)) continue
      items.set(id, markDebt(d))
      summary = markSummary(summary)
      continue
    }
    // Over the balance without «переплата» Vault refuses it: not counted.
    const over = op.amount - Math.max(0, d.balance) > CENT && !op.overpay
    if (!sure || over) {
      items.set(id, markDebt(d))
      summary = markSummary(summary)
      continue
    }
    const after = repay(d, op, asOf)
    items.set(id, after)
    summary = moveTotals(summary, d, after)
  }
  return { ...data, summary, items: data.items.map((d) => items.get(d.id) ?? d) }
}

/** Money put aside in the plan's currency joins what is saved; the plan's forecast waits for Vault. */
export function withPendingPlans(data: Plans, list: PendingOp[]): Plans {
  const plans = new Map(data.items.map((p) => [p.id, p]))
  for (const { op, sure } of list) {
    if (op.type !== 'plan.contribute' && op.type !== 'plan.update') continue
    const id = op.type === 'plan.contribute' ? op.planId : op.id
    const p = plans.get(id)
    if (!p) continue
    const pending = p.pending ?? { saved: 0, changed: false }
    if (op.type === 'plan.update') {
      if (changesTerms(op)) plans.set(id, { ...p, pending: { ...pending, changed: true } })
      continue
    }
    plans.set(
      id,
      sure && op.currency === p.currency
        ? {
            ...p,
            saved: r2(p.saved + op.amount),
            pending: { ...pending, saved: pending.saved + 1 }
          }
        : { ...p, pending: { ...pending, changed: true } }
    )
  }
  return { ...data, items: data.items.map((p) => plans.get(p.id) ?? p) }
}
