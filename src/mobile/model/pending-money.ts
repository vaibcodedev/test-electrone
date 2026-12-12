/**
 * Money added or changed on this phone, in the section totals before Vault has it: a month's income, expenses and
 * profit, a debt's balance and the debts' totals, what is put aside for a plan. Entries waiting for Vault count, and
 * those Vault has applied while the snapshot on screen doesn't have them yet (`appliedIn`); refused ones never do.
 * Each sum stays in its currency (as Vault's: never converted). What can't be counted for sure is only marked
 * (`changed`): a change of a record, an entry Vault's answer says nothing about.
 */
import { r2 } from '@shared/domain/debts'
import type {
  OutboxApplied,
  PhoneOp,
  PhoneOpOf,
  PhoneOpType,
  PhoneSnapshot,
  SectionData,
  SnapshotSections
} from '@shared/domain/phone'
import { monthOf } from '@shared/domain/plans/months'
import { asEdit, editShown } from './edits'
import { withPendingDebts, withPendingPlans } from './pending-debts'
import { moreEffect, withPendingLiving, withPendingPlatforms } from './pending-more'
import type { OutboxSnapshotView } from './pending'

/** Operations that move a total. */
const MONEY_OPS = new Set<PhoneOpType>([
  'income.create',
  'expense.create',
  'regular-income.receive',
  'subscription.pay',
  'debt.create',
  'debt.repay',
  'debt.entry',
  'withdrawal.create',
  'plan.contribute',
  'income.update',
  'expense.update',
  'debt.update',
  'plan.update'
])

/** A phone entry over the snapshot: `sure` — it is not in it (counted); otherwise it may be (only marked). */
export interface PendingOp {
  op: PhoneOp
  sure: boolean
}

/** Every record id in a snapshot (any `id` string inside its sections). */
export function snapshotIds(snapshot: PhoneSnapshot): Set<string> {
  const out = new Set<string>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) for (const x of v) walk(x)
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v))
        if (k === 'id' && typeof x === 'string') out.add(x)
        else walk(x)
  }
  walk(snapshot.sections)
  return out
}

/**
 * Whether the snapshot already has what Vault applied: the change is in its record, the record it made is there, or
 * the snapshot was made after it was applied (a repayment, money put aside: no record of their own in it). null — the
 * answer said nothing that tells.
 */
export function appliedIn(
  snapshot: PhoneSnapshot,
  applied: OutboxApplied,
  ids: () => ReadonlySet<string>
): boolean | null {
  const edit = asEdit(applied.entry.op)
  const shown = edit ? editShown(snapshot, edit) : null
  if (shown !== null) return shown
  if (!edit && applied.ref && ids().has(applied.ref.id)) return true
  return applied.at === undefined ? null : snapshot.createdAt >= applied.at
}

/** The phone's money entries the snapshot doesn't have yet: just applied first, then the waiting ones, oldest first. */
export function pendingMoney(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PendingOp[] {
  let ids: Set<string> | undefined
  const known = (): Set<string> => (ids ??= snapshotIds(snapshot))
  const out: PendingOp[] = []
  for (const a of view.recent) {
    if (!MONEY_OPS.has(a.entry.op.type)) continue
    const there = appliedIn(snapshot, a, known)
    if (there !== true) out.push({ op: a.entry.op, sure: there === false })
  }
  for (const e of view.entries)
    if (e.state !== 'rejected' && MONEY_OPS.has(e.op.type)) out.push({ op: e.op, sure: true })
  return out
}

type Month = SectionData<'income'>['months'][number]

/**
 * One sum a phone entry adds to a month: income, an expense (of a category), or a withdrawal's fee — in the profit
 * only, as Vault's month report counts it (its «Витрати» are the expense records).
 */
export interface MonthEffect {
  month: string
  side: 'income' | 'expenses' | 'fee'
  amount: number
  currency: string
  category?: string
}

type Edit = PhoneOpOf<'income.update' | 'expense.update'>

/** A change of income or an expense moves its months' totals only by its sum, currency or date. */
const editMonths = (op: Edit): string[] =>
  op.amount === undefined && op.currency === undefined && op.at === undefined
    ? []
    : [monthOf(op.base.at), ...(op.at === undefined ? [] : [monthOf(op.at)])]

/**
 * What an entry does to the month totals. «Отримано» / «Оплачено» already there on the computer adds nothing (Vault
 * keeps the computer's mark); a payment the client pays is in no total.
 */
function monthEffect(
  p: PendingOp,
  s: SnapshotSections
): { effect?: MonthEffect; changed?: string[] } {
  const { op } = p
  switch (op.type) {
    case 'income.create':
      return p.sure
        ? { effect: { month: monthOf(op.at), side: 'income', ...money(op) } }
        : { changed: [monthOf(op.at)] }
    case 'expense.create':
      return p.sure
        ? {
            effect: {
              month: monthOf(op.at),
              side: 'expenses',
              category: op.category,
              ...money(op)
            }
          }
        : { changed: [monthOf(op.at)] }
    case 'regular-income.receive': {
      const month = op.key.slice(0, 7)
      const row = s.income?.regularMonths
        ?.find((m) => m.month === month)
        ?.rows.find((r) => r.id === op.id && r.key === op.key)
      if (row?.received) return {}
      return p.sure && row
        ? { effect: { month, side: 'income', ...money(op) } }
        : { changed: [month] }
    }
    case 'subscription.pay': {
      const sub = s.expenses?.regular.find((r) => r.id === op.id)
      if (sub && !sub.ownExpense) return {}
      const row = s.expenses?.regularMonths
        ?.find((m) => m.month === op.month)
        ?.rows.find((r) => r.id === op.id)
      if (row?.paid) return {}
      return p.sure && row && sub
        ? {
            effect: { month: op.month, side: 'expenses', category: sub.category, ...money(op) }
          }
        : { changed: [op.month] }
    }
    case 'withdrawal.create':
    case 'debt.entry':
      return moreEffect(p, op, s)
    case 'income.update':
    case 'expense.update':
      return { changed: editMonths(op) }
    default:
      return {}
  }
}

const money = (op: { amount: number; currency: string }): { amount: number; currency: string } => ({
  amount: op.amount,
  currency: op.currency
})

const plus = (m: Record<string, number>, currency: string, n: number): Record<string, number> => ({
  ...m,
  [currency]: r2((m[currency] ?? 0) + n)
})

const EMPTY_MONTH = (month: string): Month => ({
  month,
  incomeTotal: {},
  contracts: {},
  otherIncome: {},
  expenses: {},
  creditPurchases: {},
  profit: {},
  expensesByCategory: []
})

function applyEffect(m: Month, e: MonthEffect): Month {
  const pending = m.pending ?? { income: 0, expenses: 0, changed: false }
  if (e.side === 'income')
    return {
      ...m,
      incomeTotal: plus(m.incomeTotal, e.currency, e.amount),
      otherIncome: plus(m.otherIncome, e.currency, e.amount),
      profit: plus(m.profit, e.currency, e.amount),
      pending: { ...pending, income: pending.income + 1 }
    }
  if (e.side === 'fee')
    return {
      ...m,
      profit: plus(m.profit, e.currency, -e.amount),
      pending: { ...pending, expenses: pending.expenses + 1 }
    }
  const category = e.category ?? 'other'
  const has = m.expensesByCategory.some((c) => c.category === category && c.currency === e.currency)
  const byCategory = has
    ? m.expensesByCategory.map((c) =>
        c.category === category && c.currency === e.currency
          ? { ...c, amount: r2(c.amount + e.amount) }
          : c
      )
    : [...m.expensesByCategory, { category, amount: e.amount, currency: e.currency }]
  return {
    ...m,
    expenses: plus(m.expenses, e.currency, e.amount),
    profit: plus(m.profit, e.currency, -e.amount),
    expensesByCategory: byCategory.sort((a, b) => b.amount - a.amount),
    pending: { ...pending, expenses: pending.expenses + 1 }
  }
}

/**
 * The months with the phone's entries in their totals. A month newer than the snapshot's newest (the computer was off
 * when it began) is added with the phone's entries alone; an older month the snapshot has no totals for is left out.
 */
export function withPendingMonths(
  months: Month[],
  s: SnapshotSections,
  list: PendingOp[]
): Month[] {
  const effects: MonthEffect[] = []
  const changed = new Set<string>()
  for (const p of list) {
    const { effect, changed: marked } = monthEffect(p, s)
    if (effect) effects.push(effect)
    for (const m of marked ?? []) changed.add(m)
  }
  if (!effects.length && !changed.size) return months
  const newest = months.reduce((top, m) => (m.month > top ? m.month : top), '')
  const added = [...new Set(effects.map((e) => e.month))]
    .filter((m) => m > newest)
    .sort()
    .reverse()
    .map(EMPTY_MONTH)
  return [...added, ...months].map((m) => {
    let out = m
    for (const e of effects) if (e.month === m.month) out = applyEffect(out, e)
    if (!changed.has(m.month)) return out
    return { ...out, pending: { income: 0, expenses: 0, ...out.pending, changed: true } }
  })
}

/** The snapshot with the phone's money entries in its totals (before the marks and changes are laid over it). */
export function withPendingMoney(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const list = pendingMoney(snapshot, view)
  if (!list.length) return snapshot
  const s = snapshot.sections
  const sections: SnapshotSections = {
    ...s,
    income: s.income && {
      ...s.income,
      months: withPendingMonths(s.income.months, s, list),
      platforms: s.income.platforms && withPendingPlatforms(s.income.platforms, list)
    },
    expenses: s.expenses && {
      ...s.expenses,
      months: withPendingMonths(s.expenses.months, s, list),
      living: s.expenses.living && withPendingLiving(s.expenses.living, list)
    },
    debts: s.debts && withPendingDebts(s.debts, list, snapshot.createdAt),
    plans: s.plans && withPendingPlans(s.plans, list)
  }
  return { ...snapshot, sections }
}
