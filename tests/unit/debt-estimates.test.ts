/** Debts: the balance derived from the history (one source of truth) and the approximate estimates. */
import { describe, expect, it } from 'vitest'
import {
  closedAtOf,
  debtCharges,
  debtLedger,
  debtStatus,
  repayOverBalance,
  type DebtEntry,
  type DebtEntryKind
} from '@shared/domain/debts'
import {
  payoff,
  paymentDate,
  paymentToCloseBy,
  paymentsLeftAt,
  requiredPayment,
  type DebtTerms
} from '@shared/domain/debt-estimates'

const day = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime()
let n = 0
const e = (
  kind: DebtEntryKind,
  at: number,
  amount: number,
  charge: number | null = null
): Pick<DebtEntry, 'id' | 'kind' | 'at' | 'amount' | 'charge' | 'createdAt'> => ({
  id: `e${++n}`,
  kind,
  at,
  amount,
  charge,
  createdAt: n
})

const terms = (t: Partial<DebtTerms>): DebtTerms => ({
  kind: 'plain',
  balance: 1000,
  rate: null,
  ratePeriod: 'year',
  minPayment: null,
  minPercent: null,
  payDay: null,
  graceUntil: null,
  paymentsLeft: null,
  monthlyFee: null,
  feeStopsEarly: false,
  startAt: day(2026, 1, 1),
  ...t
})

describe('ledger', () => {
  it('derives the balance from the start balance and every kind of entry, in date order', () => {
    const entries = [
      e('repay', day(2026, 1, 20), 300),
      e('borrow', day(2026, 1, 10), 200),
      e('interest', day(2026, 1, 31), 25),
      e('fee', day(2026, 2, 1), 5),
      e('repay', day(2026, 2, 5), 130, 30)
    ]
    const { rows, balance } = debtLedger(1000, entries)
    expect(rows.map((r) => r.balanceAfter)).toEqual([1200, 900, 925, 930, 830])
    expect(balance).toBe(830)
    // The commission part of a repayment is a charge, the rest lowers the balance.
    expect(rows[4]).toMatchObject({ delta: -100, charged: 30 })
  })

  it('a reconcile keeps the bank figure: fixing an earlier entry moves the difference, not the balance', () => {
    const repay = e('repay', day(2026, 3, 2), 100)
    // The bank shows 950 after a payment of 100: +50, of which the person said 30 is interest.
    const rec = e('reconcile', day(2026, 3, 31), 950, 30)
    expect(debtLedger(1000, [repay, rec])).toMatchObject({ balance: 950 })
    expect(debtLedger(1000, [repay, rec]).rows[1]).toMatchObject({ delta: 50, charged: 30 })
    const fixed = { ...repay, amount: 120 }
    const after = debtLedger(1000, [fixed, rec])
    expect(after.balance).toBe(950)
    expect(after.rows[1]).toMatchObject({ delta: 70, charged: 30 })
    // The difference shrinks below the stated interest: the interest is clamped to it.
    const smaller = debtLedger(1000, [{ ...repay, amount: 60 }, rec])
    expect(smaller.rows[1]).toMatchObject({ delta: 10, charged: 10 })
    // Lower than the ledger: a correction, no expense.
    expect(debtLedger(1000, [e('reconcile', day(2026, 3, 31), 900, 50)]).rows[0]).toMatchObject({
      delta: -100,
      charged: 0
    })
    // A row from before the question (no stated part): growth, not an expense.
    expect(debtLedger(1000, [e('reconcile', day(2026, 3, 31), 1100)]).rows[0]).toMatchObject({
      delta: 100,
      charged: 0
    })
    // An overpayment going back to 0 is no interest, only the part above zero can be.
    const over = debtLedger(100, [
      e('repay', day(2026, 4, 1), 200),
      e('reconcile', day(2026, 4, 2), 30, 999)
    ])
    expect(over.rows[1]).toMatchObject({ delta: 130, charged: 30 })
  })

  it('status, closing date and reopening', () => {
    const pay = e('repay', day(2026, 4, 1), 500)
    const { rows, balance } = debtLedger(500, [pay])
    expect(debtStatus(balance)).toBe('closed')
    expect(closedAtOf(500, day(2026, 3, 1), rows)).toBe(pay.at)
    const more = debtLedger(500, [pay, e('borrow', day(2026, 4, 10), 50)])
    expect(debtStatus(more.balance)).toBe('open')
    expect(closedAtOf(500, day(2026, 3, 1), more.rows)).toBeNull()
    expect(debtStatus(debtLedger(500, [e('repay', day(2026, 4, 1), 600)]).balance)).toBe('overpaid')
    // Float sums of kopecks still close.
    expect(debtStatus(debtLedger(0.3, [e('repay', 1, 0.1), e('repay', 2, 0.2)]).balance)).toBe(
      'closed'
    )
  })

  it('a repayment over the balance before it is reported with the excess', () => {
    const a = e('repay', day(2026, 5, 1), 400)
    const b = e('repay', day(2026, 5, 2), 700)
    expect(repayOverBalance(1000, [a, b], a.id)).toBeNull()
    expect(repayOverBalance(1000, [a, b], b.id)).toBe(100)
  })

  it('charges are expenses only for «Я винен», once per entry', () => {
    const entries = [
      e('interest', day(2026, 6, 1), 10),
      e('repay', day(2026, 6, 2), 50, 5),
      e('borrow', day(2026, 6, 3), 99)
    ]
    const debt = { id: 'd', title: 'Банк', currency: 'UAH' as const, startBalance: 100 }
    expect(debtCharges({ ...debt, direction: 'owe' }, entries).map((c) => c.amount)).toEqual([
      10, 5
    ])
    expect(debtCharges({ ...debt, direction: 'owed' }, entries)).toEqual([])
  })
})

describe('estimates', () => {
  const from = day(2026, 1, 15)

  it('payment dates clamp to the month end and start on or after today', () => {
    expect(new Date(paymentDate(31, from, 0)).getDate()).toBe(31)
    expect(new Date(paymentDate(31, from, 1))).toEqual(new Date(day(2026, 2, 28)))
    expect(paymentDate(10, from, 0)).toBe(day(2026, 2, 10))
    expect(paymentDate(15, from, 0)).toBe(day(2026, 1, 15))
    // Without a payment day — a month after.
    expect(paymentDate(null, from, 0)).toBe(day(2026, 2, 15))
  })

  it('zero rate: months = balance / payment, the last one smaller', () => {
    const r = payoff(terms({ balance: 1000 }), 300, from)
    expect(r).toMatchObject({ kind: 'closes', months: 4, overpay: 0, lastPayment: 100 })
  })

  it('with interest it overpays; a payment that only covers interest never closes', () => {
    const t = terms({ kind: 'other', balance: 10000, rate: 3, ratePeriod: 'month' })
    const r = payoff(t, 1000, from)
    expect(r.kind).toBe('closes')
    if (r.kind === 'closes') {
      expect(r.months).toBe(13)
      expect(r.overpay).toBeGreaterThan(1500)
      expect(r.overpay).toBeLessThan(2500)
    }
    expect(payoff(t, 300, from).kind).toBe('never')
    expect(payoff(t, 0, from).kind).toBe('never')
    expect(payoff(terms({ balance: 0 }), 100, from).kind).toBe('paid')
  })

  it('card grace period: repaid within it — no interest; later — interest from the start', () => {
    const t = terms({
      kind: 'card',
      balance: 2000,
      rate: 3,
      ratePeriod: 'month',
      payDay: 25,
      graceUntil: day(2026, 3, 1)
    })
    expect(payoff(t, 1000, from)).toMatchObject({ kind: 'closes', months: 2, overpay: 0 })
    const slow = payoff(t, 500, from)
    expect(slow.kind === 'closes' && slow.overpay).toBeGreaterThan(60)
  })

  it('installment: the commission each month; early repayment keeps or stops it', () => {
    const base = terms({
      kind: 'installment',
      balance: 6000,
      minPayment: 1100,
      paymentsLeft: 6,
      monthlyFee: 100,
      payDay: 20,
      startAt: from
    })
    expect(payoff(base, 1100, from)).toMatchObject({ months: 6, overpay: 600 })
    // Paid off in 3 months: the remaining commission is still due when it doesn't stop.
    expect(payoff(base, 2100, from)).toMatchObject({ months: 3, overpay: 600 })
    expect(payoff({ ...base, feeStopsEarly: true }, 2100, from)).toMatchObject({
      months: 3,
      overpay: 300
    })
    expect(requiredPayment(base, from)).toBe(1100)
    expect(requiredPayment({ ...base, minPayment: null }, from)).toBe(1100)
    expect(paymentsLeftAt(base, day(2026, 3, 21))).toBe(3)
  })

  it('required payment: card minimum is the bigger of fixed and %, never above the balance', () => {
    const card = terms({ kind: 'card', balance: 10000, minPayment: 100, minPercent: 5 })
    expect(requiredPayment(card, from)).toBe(500)
    expect(requiredPayment({ ...card, balance: 1000 }, from)).toBe(100)
    expect(requiredPayment({ ...card, balance: 50 }, from)).toBe(50)
    expect(requiredPayment(terms({}), from)).toBeNull()
    expect(payoff(card, 200, from)).toMatchObject({ belowRequired: true })
  })

  it('payment to close by a date: enough, and not a kopeck more', () => {
    const t = terms({ kind: 'other', balance: 10000, rate: 24, ratePeriod: 'year', payDay: 1 })
    const by = day(2026, 12, 31)
    const r = paymentToCloseBy(t, by, from)
    expect(r.kind).toBe('monthly')
    if (r.kind !== 'monthly') return
    expect(r.months).toBe(11)
    const ok = payoff(t, r.payment, from)
    expect(ok.kind === 'closes' && ok.months <= 11).toBe(true)
    const less = payoff(t, r.payment - 0.01, from)
    expect(less.kind === 'closes' && less.months > 11).toBe(true)
    expect(paymentToCloseBy(t, day(2026, 1, 20), from)).toEqual({ kind: 'now', payment: 10000 })
    expect(paymentToCloseBy(terms({ balance: 900 }), day(2026, 4, 15), from)).toMatchObject({
      kind: 'monthly',
      payment: 300,
      months: 3
    })
  })

  it('grace interest charged once after the grace period does not make a closing debt «never»', () => {
    // 10 000 at 3,1 %/month, two payment days (25 Jan, 25 Feb) inside the grace period, 500 a month:
    // 9 500 → 9 000, then March adds 279 + the held-back 604,50 (→ 9 383,50) and the balance shrinks again.
    const t = terms({
      kind: 'card',
      balance: 10000,
      rate: 3.1,
      ratePeriod: 'month',
      payDay: 25,
      graceUntil: day(2026, 3, 1)
    })
    expect(payoff(t, 500, from)).toMatchObject({
      kind: 'closes',
      months: 32,
      closesAt: day(2028, 8, 25),
      overpay: 5779,
      lastPayment: 279
    })
    const by = paymentToCloseBy(t, day(2027, 1, 31), from)
    expect(by).toEqual({ kind: 'monthly', payment: 943.89, months: 13, overpay: 2270.43 })
    expect(payoff(t, 943.88, from)).toMatchObject({ months: 14 })
  })

  it('installment payments left: a payment on the start day is already in the balance', () => {
    const t = { paymentsLeft: 6, payDay: 15, startAt: day(2026, 1, 15) }
    expect(paymentsLeftAt(t, day(2026, 1, 16))).toBe(6)
    expect(paymentsLeftAt(t, day(2026, 2, 16))).toBe(5)
  })

  it('payment to close by a date is bounded even for absurd rates and far dates', () => {
    const t = terms({
      kind: 'other',
      balance: 99_999_999,
      rate: 1000,
      ratePeriod: 'month',
      payDay: 1
    })
    const started = Date.now()
    const r = paymentToCloseBy(t, day(2075, 12, 31), from)
    expect(Date.now() - started).toBeLessThan(2000)
    expect(r.kind === 'monthly' || r.kind === 'now').toBe(true)
    if (r.kind === 'monthly') expect(Number.isFinite(r.payment)).toBe(true)
  })
})
