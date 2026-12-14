/**
 * Regular payments and incomes at their edges: a yearly payment only in its month (and 1/12 in «на місяць»), a paid
 * month that stays listed after switching off, a mark in another currency, unmark and mark again, a client's mark
 * that becomes mine after the switch, and «увімкнути знову» with a start ahead. The clock is fixed on 10 May 2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { switchedOn } from '@main/domains/finance/switched-on'
import { expenses } from '@main/db/schema'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()
const TODAY = at(2026, 5, 10)

let v: Vault
let fin: FinanceModule
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(TODAY)
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

describe('switchedOn', () => {
  const midnight = new Date(2026, 4, 10).getTime()

  it('only off → on moves the start; to today when it was earlier or none', () => {
    expect(switchedOn({ active: false, startedAt: null }, { active: true })).toEqual({
      startedAt: midnight
    })
    expect(switchedOn({ active: false, startedAt: at(2026, 1, 1) }, { active: true })).toEqual({
      startedAt: midnight
    })
    expect(switchedOn({ active: true, startedAt: null }, { active: true })).toEqual({})
    expect(
      switchedOn({ active: false, startedAt: null }, { amount: 5 } as { active?: boolean })
    ).toEqual({})
  })

  it('a start ahead stays; a start ahead given with the switch stays too, an earlier one becomes today', () => {
    expect(switchedOn({ active: false, startedAt: at(2026, 7, 1) }, { active: true })).toEqual({})
    expect(
      switchedOn({ active: false, startedAt: null }, { active: true, startedAt: at(2026, 6, 1) })
    ).toEqual({})
    expect(
      switchedOn({ active: false, startedAt: null }, { active: true, startedAt: at(2026, 4, 1) })
    ).toEqual({ startedAt: midnight })
    // Today itself, from midnight, is no earlier than today.
    expect(
      switchedOn({ active: false, startedAt: null }, { active: true, startedAt: midnight })
    ).toEqual({})
  })
})

describe('a yearly regular payment', () => {
  it('is due only in its month, every year; «на місяць» counts 1/12 of it, rounded to kopecks', async () => {
    const api = fin.api()
    const s = await api.createSubscription({
      title: 'Домен',
      amount: 100,
      period: 'yearly',
      billingMonth: 7,
      billingDay: 31
    })
    expect(await api.subscriptionMonth({ month: '2026-07' })).toEqual([])
    const [aug] = await api.subscriptionMonth({ month: '2026-08' })
    expect(aug).toMatchObject({ id: s.id, dueAt: at(2026, 8, 31), expenseId: null })
    expect((await api.subscriptionMonth({ month: '2027-08' }))[0].dueAt).toBe(at(2027, 8, 31))
    expect((await api.overview()).monthlySubscriptions).toEqual({ USD: 8.33 })
  })
})

describe('marks of a regular payment', () => {
  it('a paid month stays listed after switching off; the months after are not', async () => {
    const api = fin.api()
    const s = await api.createSubscription({ title: 'Оренда', amount: 100, billingDay: 5 })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-05', paid: true })
    await api.updateSubscription({ id: s.id, patch: { active: false } })
    expect((await api.subscriptionMonth({ month: '2026-05' }))[0]).toMatchObject({
      id: s.id,
      paidAmount: 100
    })
    expect(await api.subscriptionMonth({ month: '2026-06' })).toEqual([])
    // Off: no longer part of «на місяць».
    expect((await api.overview()).monthlySubscriptions).toEqual({})
  })

  it('a mark edited to another currency says its own currency and amount', async () => {
    const api = fin.api()
    const s = await api.createSubscription({ title: 'Claude', amount: 20, billingDay: 5 })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-05', paid: true })
    const [row] = await api.subscriptionMonth({ month: '2026-05' })
    await api.updateExpense({ id: row.expenseId!, patch: { currency: 'EUR', amount: 19 } })
    expect((await api.subscriptionMonth({ month: '2026-05' }))[0]).toMatchObject({
      currency: 'USD',
      paidAmount: 19,
      paidCurrency: 'EUR'
    })
    expect((await api.month({ month: '2026-05' })).expenses).toEqual({ EUR: 19 })
  })

  it('unmarked and marked again: one expense, the payment’s amount again', async () => {
    const api = fin.api()
    const s = await api.createSubscription({ title: 'Оренда', amount: 100, billingDay: 5 })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-05', paid: true, amount: 120 })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-05', paid: false })
    expect(v.db.orm.select().from(expenses).all()).toEqual([])
    await api.setSubscriptionPaid({ id: s.id, month: '2026-05', paid: true })
    expect(
      v.db.orm
        .select()
        .from(expenses)
        .all()
        .map((e) => e.amount)
    ).toEqual([100])
    // Unmarking a month that was never marked changes nothing.
    await api.setSubscriptionPaid({ id: s.id, month: '2026-04', paid: false })
    expect(v.db.orm.select().from(expenses).all()).toHaveLength(1)
  })

  it('marked «Оплачено» on its day: the expense is dated on that day at noon', async () => {
    const api = fin.api()
    const s = await api.createSubscription({ title: 'Оренда', amount: 100, billingDay: 31 })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-04', paid: true })
    expect(v.db.orm.select().from(expenses).all()[0].at).toBe(at(2026, 4, 30))
  })

  it('a client’s mark stays the client’s after the switch to mine; a new month’s mark is mine', async () => {
    const api = fin.api()
    const s = await api.createSubscription({
      title: 'Сервер',
      amount: 50,
      billingDay: 5,
      ownExpense: false
    })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-04', paid: true })
    await api.updateSubscription({ id: s.id, patch: { ownExpense: true } })
    await api.setSubscriptionPaid({ id: s.id, month: '2026-05', paid: true })
    expect((await api.month({ month: '2026-04' })).expenses).toEqual({})
    expect((await api.month({ month: '2026-05' })).expenses).toEqual({ USD: 50 })
    // Marking the client's month again (a new amount) keeps it the client's.
    await api.setSubscriptionPaid({ id: s.id, month: '2026-04', paid: true, amount: 55 })
    expect((await api.month({ month: '2026-04' })).expenses).toEqual({})
  })

  it('a payment switched off after its day this month no longer counts as «не позначено»', async () => {
    const api = fin.api()
    const s = await api.createSubscription({ title: 'Оренда', amount: 100, billingDay: 5 })
    expect((await api.month({ month: '2026-05' })).subscriptionsDue).toBe(1)
    await api.updateSubscription({ id: s.id, patch: { active: false } })
    expect((await api.month({ month: '2026-05' })).subscriptionsDue).toBe(0)
  })
})

describe('marks of a regular income', () => {
  it('a received month stays listed after switching off; unmarking it then removes it from the list', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({ title: 'Зарплата', amount: 30000, day: 5 })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-05', received: true })
    await api.updateRegularIncome({ id: r.id, patch: { active: false } })
    expect((await api.regularIncomeMonth({ month: '2026-05' }))[0]).toMatchObject({
      id: r.id,
      receivedAmount: 30000
    })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-05', received: false })
    expect(await api.regularIncomeMonth({ month: '2026-05' })).toEqual([])
  })

  it('a key that is no month or day is refused, and nothing is written', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({ title: 'Зарплата', amount: 30000, day: 5 })
    for (const key of ['2026-5', '2026-13', 'травень', '2026-05-32'])
      await expect(
        api.setRegularIncomeReceived({ id: r.id, key, received: true })
      ).rejects.toThrow()
    expect(await api.incomes({ from: 0, to: at(2030, 1, 1) })).toEqual([])
  })
})
