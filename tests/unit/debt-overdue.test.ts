/**
 * «Прострочено» for debts: a term is a date, missed once its day is over (as regular payments, `shared/due.ts`); a month
 * paid already is never overdue; only open debts; a payment day before the debt was entered is no term.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { debtOverdue } from '@shared/domain/debt-overdue'
import type { Debt } from '@shared/domain/debts'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

/** 2026, month m (1-based), day d at `h` o'clock local time. */
const at = (m: number, d: number, h = 12): number => new Date(2026, m - 1, d, h).getTime()
const NONE: ReadonlySet<string> = new Set()

type Input = Parameters<typeof debtOverdue>[0]
const card = (extra: Partial<Debt> = {}): Input => ({
  status: 'open',
  direction: 'owe',
  kind: 'card',
  required: 900,
  paidThisMonth: 0,
  paidByStart: false,
  startAt: at(10, 1),
  startPaid: false,
  payDay: 5,
  dueAt: null,
  paymentsLeft: null,
  ...extra
})

describe('debtOverdue: the monthly payment', () => {
  const today = at(12, 7)

  it('this month’s day is over and nothing paid — overdue on that day', () => {
    expect(debtOverdue(card(), NONE, today)).toEqual({ at: at(12, 5), what: 'payment' })
  })

  it('paid in full this month — not overdue; paid in part — still overdue', () => {
    expect(debtOverdue(card({ paidThisMonth: 900 }), NONE, today)).toBeNull()
    expect(debtOverdue(card({ paidThisMonth: 400 }), NONE, today)).not.toBeNull()
    // Paid inside «Станом на» (the debt was entered after paying).
    expect(debtOverdue(card({ paidByStart: true }), NONE, today)).toBeNull()
  })

  it('the payment day itself is still on time; the next morning it is overdue', () => {
    const d = card({ payDay: 7 })
    expect(debtOverdue(d, new Set(['2026-11']), at(12, 7, 23))).toBeNull()
    expect(debtOverdue(d, new Set(['2026-11']), at(12, 8, 0))).toEqual({
      at: at(12, 7),
      what: 'payment'
    })
  })

  it('before this month’s day — last month’s missed payment counts unless something was repaid for it', () => {
    const d = card({ payDay: 25 })
    expect(debtOverdue(d, NONE, today)).toEqual({ at: at(11, 25), what: 'payment' })
    expect(debtOverdue(d, new Set(['2026-11']), today)).toBeNull()
    // This month paid early does not pay last month: its missed payment stays overdue…
    expect(debtOverdue({ ...d, paidThisMonth: 900 }, NONE, today)).toEqual({
      at: at(11, 25),
      what: 'payment'
    })
    // …until something is repaid for it.
    expect(
      debtOverdue({ ...d, paidThisMonth: 900 }, new Set(['2026-11', '2026-12']), today)
    ).toBeNull()
  })

  it('a payment day before the debt was entered, or paid inside its start, is no term', () => {
    expect(debtOverdue(card({ payDay: 25, startAt: at(11, 30) }), NONE, today)).toBeNull()
    expect(debtOverdue(card({ payDay: 5, startAt: at(12, 6) }), NONE, today)).toBeNull()
    expect(
      debtOverdue(card({ payDay: 25, startAt: at(11, 3), startPaid: true }), NONE, today)
    ).toBeNull()
  })

  it('no monthly payment, a closed debt or money owed to me — no payment term', () => {
    expect(debtOverdue(card({ required: null }), NONE, today)).toBeNull()
    expect(debtOverdue(card({ status: 'closed' }), NONE, today)).toBeNull()
    expect(debtOverdue(card({ status: 'overpaid' }), NONE, today)).toBeNull()
    expect(debtOverdue(card({ direction: 'owed', kind: 'other' }), NONE, today)).toBeNull()
  })

  it('an installment after its last scheduled payment has no more payment days', () => {
    const inst = card({ kind: 'installment', startAt: at(9, 1), paymentsLeft: 2, payDay: 5 })
    // Payments on Sep 5 and Oct 5 — December 5 is no term.
    expect(debtOverdue(inst, NONE, today)).toBeNull()
  })
})

describe('debtOverdue: «повернути до»', () => {
  const plain = (dueAt: number, extra: Partial<Debt> = {}): Input =>
    card({ kind: 'plain', required: null, payDay: null, dueAt, ...extra })

  it('missed once its day is over, in both directions, while the debt is open', () => {
    expect(debtOverdue(plain(at(12, 6)), NONE, at(12, 7))).toEqual({ at: at(12, 6), what: 'due' })
    expect(debtOverdue(plain(at(12, 7)), NONE, at(12, 7, 23))).toBeNull()
    expect(debtOverdue(plain(at(12, 6), { direction: 'owed' }), NONE, at(12, 7))).not.toBeNull()
    expect(debtOverdue(plain(at(12, 6), { status: 'closed' }), NONE, at(12, 7))).toBeNull()
  })

  it('a due date the kind doesn’t use (kept from another kind) is ignored', () => {
    expect(debtOverdue(card({ dueAt: at(11, 1) }), new Set(['2026-11']), at(12, 3))).toBeNull()
  })
})

describe('debts api: overdue on the list, the record and «Найближчий платіж»', () => {
  let v: Vault
  let fin: FinanceModule
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(12, 7))
    v = openVault()
    fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
    v.registry.register(fin.debts.descriptor)
  })
  afterEach(() => {
    v.close()
    vi.useRealTimers()
  })

  it('a missed card payment is overdue until the month’s payment is recorded', async () => {
    const api = fin.debts.api()
    const d = await api.create({
      title: 'Кредитка',
      kind: 'card',
      currency: 'UAH',
      startBalance: 10000,
      startAt: at(10, 1),
      minPercent: 5,
      payDay: 5
    })
    let got = (await api.get(d.id))!
    expect(got.required).toBe(500)
    expect(got.overdue).toEqual({ at: at(12, 5), what: 'payment' })
    // The missed day goes first: the list sorts by it and the summary shows it.
    expect(got.nextDueAt).toBe(at(12, 5))
    expect((await api.summary()).next).toMatchObject({ id: d.id, at: at(12, 5), overdue: true })

    await api.addEntry({ debtId: d.id, kind: 'repay', at: at(12, 7), amount: 500 })
    got = (await api.get(d.id))!
    expect(got.overdue).toBeNull()
    expect(got.nextDueAt).toBe(new Date(2027, 0, 5, 12).getTime())
    expect((await api.summary()).next).toMatchObject({ overdue: false })
  })

  it('an installment without a monthly payment, paid on its day, is not overdue the next morning', async () => {
    vi.setSystemTime(at(12, 5, 10))
    const api = fin.debts.api()
    const d = await api.create({
      title: 'Розстрочка',
      kind: 'installment',
      currency: 'UAH',
      startBalance: 1000,
      startAt: at(10, 20),
      paymentsLeft: 4,
      payDay: 5
    })
    // November's payment made: 750 left for 3 payments (December, January, February).
    await api.addEntry({ debtId: d.id, kind: 'repay', at: at(11, 5), amount: 250 })
    expect((await api.get(d.id))!.required).toBe(250)
    await api.addEntry({ debtId: d.id, kind: 'repay', at: at(12, 5, 10), amount: 250 })
    vi.setSystemTime(at(12, 6, 9))
    const next = (await api.get(d.id))!
    // The month's payment is counted from the month's start: 750 / 3, not 750 / 2.
    expect(next.required).toBe(250)
    expect(next.overdue).toBeNull()
  })
})
