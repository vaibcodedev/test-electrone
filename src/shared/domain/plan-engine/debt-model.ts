/** A debt month by month: required payment, interest, closing cost, the order debts are paid in. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import { monthlyRate, paymentsLeftAt, requiredPayment, type DebtTerms } from '../debt-estimates'
import { dueInMonth } from '../finance'
import { monthDiff, monthOf, type DebtOrder, type PlanDebt } from '../plans'
import { BALANCE_CAP, ceil2 } from './util'

/* ───────────── Debts month by month ───────────── */

export interface DebtState {
  d: PlanDebt
  b: number
  deferred: number
  closed: boolean
  closedIdx: number | null
  dueMonth: string | null
}

export interface DebtMonth {
  interest: number
  lump: number
  due: number
  /** What closes it this month: the balance with interest, plus commissions still due on an early-closed installment. */
  closeCost: number
  required: number
  deferredNext: number
  /** Current month: paid for it beyond its whole required payment (debt currency) — extra already sent this month. */
  paidExtra: number
}

export function newDebtState(d: PlanDebt): DebtState {
  return {
    d,
    b: r2(d.balance),
    deferred: 0,
    closed: d.balance <= CENT,
    closedIdx: null,
    dueMonth: d.dueAt !== null ? monthOf(d.dueAt) : null
  }
}

export const cloneDebt = (s: DebtState): DebtState => ({ ...s })

/**
 * The month's charges and its required payment. Mirrors `payoff` (debt-estimates): interest on the balance (a yearly
 * rate ÷ 12), a card's interest deferred while the payment day is inside the grace period and charged at once after
 * it, an installment's commission while scheduled payments remain. Required: the card or loan minimum, the installment
 * payment; a debt with a due date and no monthly payment is put aside in equal parts up to its due month; from the due
 * month on (and after an installment's schedule is over) the whole rest is required.
 */
export function debtMonth(
  s: DebtState,
  month: string,
  current: boolean,
  day: number
): DebtMonth | null {
  if (s.closed || s.b <= CENT) return null
  const t = s.d
  const at = dueInMonth(month, t.payDay ?? day)
  const rate = monthlyRate(t)
  // This month's payment already made: its interest and commission were in it, the balance is what is left after it.
  const paidNow =
    current && t.required !== null && t.paidThisMonth > CENT && t.paidThisMonth >= t.required - CENT
  let interest = rate > 0 && !paidNow ? r2(s.b * rate) : 0
  let lump = 0
  let deferred = s.deferred
  const grace = t.kind === 'card' ? t.graceUntil : null
  if (grace !== null && at <= grace) {
    deferred = r2(deferred + interest)
    interest = 0
  } else if (deferred > 0) {
    lump = deferred
    interest = r2(interest + deferred)
    deferred = 0
  }
  const installment = t.kind === 'installment'
  const fee = installment ? (t.monthlyFee ?? 0) : 0
  const left = installment ? paymentsLeftAt(t, at) : null
  const feeNow = fee > 0 && !paidNow && (t.feeStopsEarly || left === null || left > 0) ? fee : 0
  const due = r2(s.b + interest + feeNow)
  const rest =
    installment && !t.feeStopsEarly && fee > 0 && left !== null ? fee * Math.max(0, left - 1) : 0
  const closeCost = r2(due + rest)
  let required: number
  let paidExtra = 0
  if (s.dueMonth !== null && month >= s.dueMonth) {
    // Its due month (this one included) or later: the whole rest, whatever the minimum.
    required = closeCost
  } else if (current && t.required !== null) {
    required = Math.max(0, r2(t.required - t.paidThisMonth))
    paidExtra = Math.max(0, r2(t.paidThisMonth - t.required))
  } else if (current && s.dueMonth !== null && t.kind !== 'installment') {
    // Put aside in equal parts up to its due month: this month's part is counted on the balance the month started from,
    // so a payment already made in it pays the part instead of shrinking it.
    const share = ceil2((due + t.paidThisMonth) / (monthDiff(month, s.dueMonth) + 1))
    required = Math.max(0, r2(share - t.paidThisMonth))
    paidExtra = Math.max(0, r2(t.paidThisMonth - share))
  } else {
    let req = requiredPayment({ ...termsOnly(t), balance: s.b }, at)
    if (s.dueMonth !== null) {
      if (month >= s.dueMonth) req = closeCost
      else if (req === null) req = ceil2(due / (monthDiff(month, s.dueMonth) + 1))
    }
    if (installment && req === null) req = closeCost
    required = req ?? 0
  }
  return {
    interest,
    lump,
    due,
    closeCost,
    required: r2(Math.min(required, closeCost)),
    deferredNext: deferred,
    paidExtra: current ? paidExtra : 0
  }
}

function termsOnly(d: PlanDebt): DebtTerms {
  return {
    kind: d.kind,
    balance: d.balance,
    rate: d.rate,
    ratePeriod: d.ratePeriod,
    minPayment: d.minPayment,
    minPercent: d.minPercent,
    payDay: d.payDay,
    graceUntil: d.graceUntil,
    paymentsLeft: d.paymentsLeft,
    monthlyFee: d.monthlyFee,
    feeStopsEarly: d.feeStopsEarly,
    startAt: d.startAt,
    startPaid: d.startPaid
  }
}

/** Pays the month: covering what is due closes the debt (commissions still scheduled go with an early close, ≈). */
export function debtApply(s: DebtState, m: DebtMonth, pay: number, idx: number): boolean {
  s.deferred = m.deferredNext
  if (pay >= m.due - CENT) {
    s.b = 0
    s.closed = true
    s.closedIdx = idx
    return true
  }
  s.b = Math.min(BALANCE_CAP, r2(m.due - pay))
  return false
}

/** The date a debt «wants» to be closed by: its due date, or a card's grace end while it is ahead. */
function deadlineKey(d: PlanDebt, now: number): number {
  const keys = [
    d.dueAt,
    d.kind === 'card' && d.graceUntil !== null && d.graceUntil >= now ? d.graceUntil : null
  ]
  return Math.min(...keys.map((k) => k ?? Infinity))
}

/** Effective monthly cost of a debt, %: its rate, or an installment's commission when paying early stops it. */
function costRate(d: PlanDebt, balance: number): number {
  const fee =
    d.kind === 'installment' && d.feeStopsEarly && d.monthlyFee && balance > 0
      ? d.monthlyFee / balance
      : 0
  return monthlyRate(d) + fee
}

/** Debts in the order extra money goes to them (stable: equal keys keep the list order). */
export function ordered(
  states: DebtState[],
  order: DebtOrder,
  now: number,
  toBase: (c: Currency, v: number) => number
): DebtState[] {
  const byDeadline = (a: DebtState, b: DebtState): number =>
    deadlineKey(a.d, now) - deadlineKey(b.d, now)
  const byRate = (a: DebtState, b: DebtState): number => costRate(b.d, b.b) - costRate(a.d, a.b)
  const byBalance = (a: DebtState, b: DebtState): number =>
    toBase(a.d.currency, a.b) - toBase(b.d.currency, b.b)
  const chain = {
    deadline: [byDeadline, byRate, byBalance],
    rate: [byRate, byDeadline, byBalance],
    balance: [byBalance, byRate, byDeadline]
  }[order]
  return states
    .map((s, i) => ({ s, i }))
    .sort((a, b) => {
      for (const f of chain) {
        const v = f(a.s, b.s)
        if (v !== 0 && !Number.isNaN(v)) return v
      }
      return a.i - b.i
    })
    .map((x) => x.s)
}
