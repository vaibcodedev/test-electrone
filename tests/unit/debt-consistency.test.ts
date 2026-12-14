/**
 * One debt, three places that speak of this month's payment: the debt's page (`dueLeft` of the record), the calendar
 * (its payment day done or not) and «Найближчий платіж» / «до сплати цього місяця» of the summary. After every
 * repayment — partial, to the kopeck, beyond — all three say the same. The clock is fixed on 10 March 2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { CENT, dueLeft, type Debt } from '@shared/domain/debts'
import type { DebtsApi } from '@shared/api'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const day = (m: number, d: number): number => new Date(2026, m - 1, d, 12).getTime()

let v: Vault
let fin: FinanceModule
let api: DebtsApi
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(day(3, 10))
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
  v.registry.register(fin.debts.descriptor)
  api = fin.debts.api()
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

const loan = (over: Partial<Parameters<DebtsApi['create']>[0]> = {}): Promise<Debt> =>
  api.create({
    title: 'Кредит',
    kind: 'other',
    currency: 'UAH',
    startBalance: 10000,
    // After February's payment day: no missed month before this one.
    startAt: day(2, 26),
    minPayment: 1000,
    payDay: 25,
    ...over
  })

/** What the three places say about March. */
async function march(id: string): Promise<{
  left: number | null
  calendarDone: boolean
  dueThisMonth: number | undefined
  next: { at: number; amount: number | null } | null
}> {
  const d = (await api.get(id))!
  const pay = fin.debts
    .calendarFeed(day(3, 1), day(3, 31))
    .find((i) => i.key === `debt-pay:${id}:2026-03`)!
  const s = await api.summary()
  return {
    left: dueLeft(d),
    calendarDone: !!pay.done,
    dueThisMonth: s.dueThisMonth.UAH,
    next: s.next && { at: s.next.at, amount: s.next.amount }
  }
}

describe('this month’s payment, three ways', () => {
  it('agree after every repayment: part, a kopeck short, the rest, more', async () => {
    const d = await loan()
    const steps: [number, number][] = [
      [300, 700],
      [699.99, 0.01],
      [0.01, 0],
      [500, 0]
    ]
    expect(await march(d.id)).toEqual({
      left: 1000,
      calendarDone: false,
      dueThisMonth: 1000,
      next: { at: day(3, 25), amount: 1000 }
    })
    let at = 2
    for (const [amount, left] of steps) {
      await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, at++), amount })
      const m = await march(d.id)
      expect(m.left).toBe(left)
      expect(m.calendarDone).toBe(left <= CENT)
      expect(m.dueThisMonth).toBe(left > CENT ? left : undefined)
      // Paid: «Найближчий платіж» goes on to April's.
      expect(m.next?.at).toBe(left > CENT ? day(3, 25) : day(4, 25))
      if (left > CENT) expect(m.next?.amount).toBe(left)
    }
  })

  it('a repayment marked for another month pays nothing of this one', async () => {
    const d = await loan()
    await api.addEntry({
      debtId: d.id,
      kind: 'repay',
      at: day(3, 5),
      amount: 1000,
      forMonth: '2026-02'
    })
    const m = await march(d.id)
    expect(m).toMatchObject({ left: 1000, calendarDone: false, dueThisMonth: 1000 })
  })

  it('entered after paying this month («уже сплачено»): nothing left anywhere, the next is April', async () => {
    const d = await loan({ startAt: day(3, 8), startPaid: true })
    expect(await march(d.id)).toEqual({
      left: 0,
      calendarDone: true,
      dueThisMonth: undefined,
      next: { at: day(4, 25), amount: 1000 }
    })
  })

  it('removing the repayment brings the payment back in all three', async () => {
    const d = await loan()
    const e = await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 2), amount: 1000 })
    expect((await march(d.id)).calendarDone).toBe(true)
    await api.removeEntry(e.id)
    expect(await march(d.id)).toMatchObject({
      left: 1000,
      calendarDone: false,
      dueThisMonth: 1000
    })
  })
})

describe('the summary over several debts', () => {
  it('per currency; the nearest payment of all; money owed to me is never a payment of mine', async () => {
    await loan({ payDay: 28, startAt: day(3, 1) })
    const usd = await loan({
      title: 'Картка',
      currency: 'USD',
      startBalance: 500,
      minPayment: 50,
      payDay: 15
    })
    await api.create({
      title: 'Другу',
      kind: 'other',
      direction: 'owed',
      currency: 'UAH',
      startBalance: 3000,
      startAt: day(2, 1),
      minPayment: 500,
      payDay: 12
    })
    const s = await api.summary()
    expect(s.owe).toEqual({ UAH: 10000, USD: 500 })
    expect(s.owed).toEqual({ UAH: 3000 })
    expect(s.dueThisMonth).toEqual({ UAH: 1000, USD: 50 })
    expect(s.next).toMatchObject({ id: usd.id, at: day(3, 15), amount: 50, currency: 'USD' })
    expect(s.count).toBe(3)
  })

  it('a closed debt leaves the totals and counts as closed', async () => {
    const d = await loan({ startBalance: 800, minPayment: 1000 })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 2), amount: 800 })
    const s = await api.summary()
    expect(s).toMatchObject({ count: 0, owe: {}, dueThisMonth: {}, next: null, closedCount: 1 })
  })
})
