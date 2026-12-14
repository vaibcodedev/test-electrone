/**
 * The debt ledger at its edges: entries of one day in the order they were written, a repayment's charge bigger than
 * the repayment, overpayments that grow or only stay, closing and reopening more than once, kopeck sums, the month's
 * payment still to pay (`dueLeft`) and fields a kind does not use.
 */
import { describe, expect, it } from 'vitest'
import {
  CENT,
  closedAtOf,
  debtCharges,
  debtLedger,
  debtStatus,
  dueLeft,
  kindField,
  ledgerOrder,
  newOverpayment,
  overpaidRepays,
  repayOverBalance,
  type DebtEntry,
  type DebtEntryKind
} from '@shared/domain/debts'

const day = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()
type Entry = Pick<DebtEntry, 'id' | 'kind' | 'at' | 'amount' | 'charge' | 'createdAt'>
let n = 0
const e = (
  kind: DebtEntryKind,
  at: number,
  amount: number,
  charge: number | null = null,
  createdAt = ++n
): Entry => ({ id: `e${++n}`, kind, at, amount, charge, createdAt })

describe('ledgerOrder', () => {
  it('by date; one day — in the order written; same moment — by id, so the order never jumps', () => {
    const a = { ...e('repay', day(2026, 5, 1), 1, null, 30), id: 'b' }
    const b = { ...e('borrow', day(2026, 5, 1), 1, null, 10), id: 'z' }
    const c = { ...e('fee', day(2026, 4, 30), 1, null, 99), id: 'y' }
    const d = { ...e('fee', day(2026, 5, 1), 1, null, 30), id: 'a' }
    expect(ledgerOrder([a, b, c, d]).map((x) => x.id)).toEqual(['y', 'z', 'a', 'b'])
  })

  it('the order matters: a repayment written before a borrowing the same day is over the balance then', () => {
    const repay = e('repay', day(2026, 5, 1), 150, null, 1)
    const borrow = e('borrow', day(2026, 5, 1), 100, null, 2)
    expect(repayOverBalance(100, [repay, borrow], repay.id)).toBe(50)
    expect(repayOverBalance(100, [{ ...repay, createdAt: 3 }, borrow], repay.id)).toBeNull()
  })
})

describe('debtLedger: the edges', () => {
  it('a repayment’s charge bigger than the repayment is clamped to it: never a negative principal', () => {
    const { rows, balance } = debtLedger(1000, [e('repay', day(2026, 5, 1), 50, 80)])
    expect(rows[0].charged).toBe(50)
    expect(rows[0].balanceAfter).toBe(1000)
    expect(balance).toBe(1000)
  })

  it('a charge of 0 or none: the whole repayment lowers the balance', () => {
    expect(debtLedger(1000, [e('repay', day(2026, 5, 1), 50, 0)]).balance).toBe(950)
    expect(debtLedger(1000, [e('repay', day(2026, 5, 1), 50)]).rows[0].charged).toBe(0)
  })

  it('a start balance with kopecks beyond the cent is rounded, and so is every step', () => {
    const { rows, balance } = debtLedger(100.006, [e('repay', day(2026, 5, 1), 0.1)])
    expect(rows[0].balanceAfter).toBe(99.91)
    expect(balance).toBe(99.91)
  })

  it('a hundred repayments of 0,01 close a debt of 1,00 exactly', () => {
    const entries = Array.from({ length: 100 }, (_, i) => e('repay', day(2026, 5, 1) + i, 0.01))
    const { balance } = debtLedger(1, entries)
    expect(balance).toBe(0)
    expect(debtStatus(balance)).toBe('closed')
  })

  it('a reconcile on an overpaid debt to a figure still below 0 is no interest', () => {
    const rows = debtLedger(100, [
      e('repay', day(2026, 5, 1), 150),
      e('reconcile', day(2026, 5, 2), -20, 999)
    ]).rows
    expect(rows[1]).toMatchObject({ delta: 30, charged: 0, balanceAfter: -20 })
  })

  it('a reconcile with a negative stated part counts no interest', () => {
    expect(debtLedger(100, [e('reconcile', day(2026, 5, 2), 150, -10)]).rows[0].charged).toBe(0)
  })
})

describe('debtStatus and closedAtOf', () => {
  it('half a kopeck either way is still closed; more is open or overpaid', () => {
    expect(debtStatus(CENT)).toBe('closed')
    expect(debtStatus(-CENT)).toBe('closed')
    expect(debtStatus(0.01)).toBe('open')
    expect(debtStatus(-0.01)).toBe('overpaid')
  })

  it('entered at 0 — closed from its start; borrowed again — open; repaid — closed on the last repayment', () => {
    const start = day(2026, 1, 1)
    expect(closedAtOf(0, start, [])).toBe(start)
    const borrow = e('borrow', day(2026, 2, 1), 100)
    const first = e('repay', day(2026, 3, 1), 100)
    const again = e('borrow', day(2026, 4, 1), 50)
    const last = e('repay', day(2026, 5, 1), 60)
    const rows = debtLedger(0, [borrow, first, again, last]).rows
    expect(closedAtOf(0, start, rows.slice(0, 1))).toBeNull()
    expect(closedAtOf(0, start, rows.slice(0, 2))).toBe(first.at)
    expect(closedAtOf(0, start, rows.slice(0, 3))).toBeNull()
    // Overpaid by 10 is closed too, from the day it went to 0 or below.
    expect(closedAtOf(0, start, rows)).toBe(last.at)
  })

  it('an overpaid debt that stays overpaid keeps the day it first went to 0', () => {
    const over = e('repay', day(2026, 3, 1), 150)
    const fee = e('fee', day(2026, 3, 5), 10)
    expect(closedAtOf(100, day(2026, 1, 1), debtLedger(100, [over, fee]).rows)).toBe(over.at)
  })
})

describe('overpayments', () => {
  it('overpaidRepays: each repayment over the balance right before it, only those', () => {
    const a = e('repay', day(2026, 5, 1), 80)
    const b = e('repay', day(2026, 5, 2), 50)
    const c = e('repay', day(2026, 5, 3), 5)
    // 100 − 80 = 20 left; 50 is 30 over; then −30 and 5 more is 5 over (nothing was owed).
    expect(overpaidRepays(100, [a, b, c])).toEqual(
      new Map([
        [b.id, 30],
        [c.id, 5]
      ])
    )
    expect(overpaidRepays(100, [a])).toEqual(new Map())
  })

  it('newOverpayment: a new one or a bigger one is news, one that only stays or shrinks is not', () => {
    const before = new Map([['r1', 30]])
    expect(newOverpayment(before, new Map([['r1', 30]]))).toBeNull()
    expect(newOverpayment(before, new Map([['r1', 10]]))).toBeNull()
    expect(newOverpayment(before, new Map([['r1', 30.004]]))).toBeNull()
    expect(newOverpayment(before, new Map([['r1', 45]]))).toEqual({ id: 'r1', over: 15 })
    // The worst of several.
    expect(
      newOverpayment(
        before,
        new Map([
          ['r1', 35],
          ['r2', 20]
        ])
      )
    ).toEqual({ id: 'r2', over: 20 })
  })

  it('repayOverBalance of an entry that is no repayment, or not there, is null', () => {
    const fee = e('fee', day(2026, 5, 1), 10)
    expect(repayOverBalance(0, [fee], fee.id)).toBeNull()
    expect(repayOverBalance(0, [fee], 'missing')).toBeNull()
  })

  it('a repayment on an overpaid debt is over by all of it', () => {
    const a = e('repay', day(2026, 5, 1), 150)
    const b = e('repay', day(2026, 5, 2), 20)
    expect(repayOverBalance(100, [a, b], b.id)).toBe(20)
  })
})

describe('dueLeft', () => {
  it('no monthly payment — null; paid before «Станом на» — 0; otherwise what is left, never below 0', () => {
    expect(dueLeft({ required: null, paidThisMonth: 500, paidByStart: false })).toBeNull()
    expect(dueLeft({ required: 1000, paidThisMonth: 0, paidByStart: true })).toBe(0)
    expect(dueLeft({ required: 1000, paidThisMonth: 400, paidByStart: false })).toBe(600)
    expect(dueLeft({ required: 1000, paidThisMonth: 1200, paidByStart: false })).toBe(0)
    // Kopecks of float sums: exactly what is left, rounded.
    expect(dueLeft({ required: 0.3, paidThisMonth: 0.1 + 0.1, paidByStart: false })).toBe(0.1)
    expect(dueLeft({ required: 100, paidThisMonth: 99.999, paidByStart: false })).toBe(0)
  })
})

describe('debtCharges: the edges', () => {
  it('a reconcile that lowered the balance is no charge; one that raised it with a stated part is', () => {
    const debt = {
      id: 'd',
      title: 'Банк',
      currency: 'USD' as const,
      startBalance: 100,
      direction: 'owe' as const
    }
    const down = e('reconcile', day(2026, 6, 1), 90, 5)
    const up = e('reconcile', day(2026, 6, 2), 120, 25)
    expect(debtCharges(debt, [down, up])).toEqual([
      {
        entryId: up.id,
        debtId: 'd',
        debtTitle: 'Банк',
        kind: 'reconcile',
        amount: 25,
        currency: 'USD',
        at: up.at
      }
    ])
  })
})

describe('kindField', () => {
  it('a field the kind uses is read; one kept from another kind counts as empty', () => {
    const card = { kind: 'card' as const, dueAt: day(2026, 1, 1), rate: 3, payDay: 5 }
    expect(kindField(card, 'rate')).toBe(3)
    expect(kindField(card, 'payDay')).toBe(5)
    expect(kindField(card, 'dueAt')).toBeNull()
    const plain = { kind: 'plain' as const, dueAt: day(2026, 1, 1), rate: 3, payDay: 5 }
    expect(kindField(plain, 'dueAt')).toBe(day(2026, 1, 1))
    expect(kindField(plain, 'rate')).toBeNull()
    expect(kindField(plain, 'payDay')).toBeNull()
  })
})
