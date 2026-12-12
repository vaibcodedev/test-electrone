import { useState } from 'react'
import {
  debtLedger,
  dueLeft,
  newOverpayment,
  overpaidRepays,
  r2,
  type Debt,
  type DebtEntryKind,
  type DebtEntryRow
} from '@shared/domain/debts'
import type { Currency } from '@shared/domain/crm'
import { monthKey } from '@/lib/format/month'
import { noonToday, type Overpay } from '../model/entry'

export interface EntryDraft {
  kind: DebtEntryKind
  repay: boolean
  owe: boolean
  at: number
  setAt: (at: number) => void
  amount: number | null
  setAmount: (amount: number | null) => void
  charge: number | null
  setCharge: (charge: number | null) => void
  spent: number | null
  setSpent: (spent: number | null) => void
  spentCurrency: Currency
  setSpentCurrency: (currency: Currency) => void
  forMonth: string
  setForMonth: (month: string) => void
  note: string
  setNote: (note: string) => void
  overpay: Overpay | null
  setOverpay: (overpay: Overpay | null) => void
  /** A repayment this entry would push over the balance (this one or a later one). */
  news: { id: string; over: number } | null
  over: number | null
  laterOver: number | null
  /** The balance before this entry. */
  before: number
  rise: number
  asksCharge: boolean
}

/** State of the history-entry form and what the debt's history would be with it. */
export function useEntryDraft(
  debt: Debt,
  history: readonly DebtEntryRow[],
  entry: DebtEntryRow | null,
  kindProp: DebtEntryKind
): EntryDraft {
  const kind = entry?.kind ?? kindProp
  const repay = kind === 'repay'
  const owe = debt.direction === 'owe'
  const [at, setAt] = useState<number>(entry?.at ?? noonToday())
  const [amount, setAmount] = useState<number | null>(
    // What is still left of this month's payment; nothing once it is paid in full.
    entry?.amount ?? (repay ? dueLeft(debt) || null : null)
  )
  // An installment's commission is pre-filled once a month: an extra (early) payment of the same month would book it twice.
  const feeTaken = history.some(
    (h) =>
      h.kind === 'repay' &&
      (h.forMonth ?? monthKey(h.at)) === monthKey(noonToday()) &&
      (h.charge ?? 0) > 0
  )
  const [charge, setCharge] = useState<number | null>(
    entry
      ? entry.charge
      : repay && debt.kind === 'installment' && !feeTaken
        ? debt.monthlyFee
        : null
  )
  const [spent, setSpent] = useState<number | null>(entry?.spent ?? null)
  const [spentCurrency, setSpentCurrency] = useState<Currency>(
    entry?.spentCurrency ?? (debt.currency === 'UAH' ? 'USD' : 'UAH')
  )
  const [forMonth, setForMonth] = useState<string>(entry?.forMonth ?? monthKey(at))
  const [note, setNote] = useState(entry?.note ?? '')
  const [overpay, setOverpay] = useState<Overpay | null>(null)

  // The history as it would be with this entry: the balance before it and a repayment over the balance.
  const draftId = entry?.id ?? '__new__'
  const draft = {
    id: draftId,
    kind,
    at,
    amount: amount ?? 0,
    charge: repay || kind === 'reconcile' ? charge : null,
    createdAt: entry?.createdAt ?? Number.MAX_SAFE_INTEGER
  }
  const others = history.filter((h) => h.id !== draftId)
  // Any repayment that this entry would push over the balance (this one, or a later one when it is backdated).
  const news =
    amount === null
      ? null
      : newOverpayment(
          overpaidRepays(debt.startBalance, history),
          overpaidRepays(debt.startBalance, [...others, draft])
        )
  const over = news && news.id === draftId ? news.over : null
  const laterOver = news && news.id !== draftId ? news.over : null
  const ledger = debtLedger(debt.startBalance, [...others, draft])
  const mine = ledger.rows.find((r) => r.id === draftId)
  const before = mine ? r2(mine.balanceAfter - mine.delta) : debt.balance
  // «Звірити залишок»: only the rise above zero can be interest; the person says how much of it is.
  const rise =
    kind === 'reconcile' && amount !== null ? Math.max(0, r2(amount - Math.max(0, before))) : 0
  const asksCharge = owe && rise > 0.005

  return {
    kind,
    repay,
    owe,
    at,
    setAt,
    amount,
    setAmount,
    charge,
    setCharge,
    spent,
    setSpent,
    spentCurrency,
    setSpentCurrency,
    forMonth,
    setForMonth,
    note,
    setNote,
    overpay,
    setOverpay,
    news,
    over,
    laterOver,
    before,
    rise,
    asksCharge
  }
}
