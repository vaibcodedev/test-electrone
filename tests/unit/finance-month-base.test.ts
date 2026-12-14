/**
 * The month in the base currency beyond plain expenses: a paid stage after its platform fee (gross − fee = net in the
 * base too), withdrawal fees at the withdrawal's own rate, connects and debt interest at the buying rate of their day,
 * amounts without a rate kept apart — and the «Надійшло» of a withdrawal worked out by itself. No network: the day
 * rates are handed in; the clock is fixed on 14 December 2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import type { RatePrices } from '@shared/domain/exchange-rates'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const at = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime()
const NOV10 = at(2026, 11, 10)

let v: Vault
let days: Map<string, RatePrices[]>
let fin: FinanceModule
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(at(2026, 12, 14))
  v = openVault()
  days = new Map([
    [
      '2026-11-10',
      [
        { currency: 'USD', sell: 40, buy: 41 },
        { currency: 'EUR', sell: 44, buy: 45 }
      ]
    ]
  ])
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm), {
    autoRates: () => [],
    days: () => days
  })
  v.registry.register(fin.debts.descriptor)
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

const nov = async (): Promise<Awaited<ReturnType<ReturnType<FinanceModule['api']>['month']>>> =>
  fin.api().month({ month: '2026-11' })

describe('contract income in the base', () => {
  it('a 100 $ stage with a 10 % fee at 40: received 4 000, fee 400, on hand 3 600', async () => {
    const platform = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Сайт',
      platformId: platform.id,
      billing: 'hourly',
      currency: 'USD'
    })
    await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 100, currency: 'USD', status: 'paid', paidAt: NOV10 })
    const r = (await nov()).inBase
    expect(r.received.total).toBe(4000)
    expect(r.fees.total).toBe(400)
    expect(r.income.total).toBe(3600)
    expect(r.received.total - r.fees.total).toBe(r.income.total)
    // The income row says the same number as the tile.
    const [row] = await fin.api().income({ from: at(2026, 11, 1), to: at(2026, 11, 30) })
    expect(row.inBase).toEqual({ base: 'UAH', amount: 3600, rate: 40, day: '2026-11-10' })
  })

  it('a stage without its day’s rate: on hand is apart, never 0', async () => {
    const p = await v.api.projects.create({ title: 'Сайт', billing: 'hourly', currency: 'GBP' })
    await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 100, currency: 'GBP', status: 'paid', paidAt: NOV10 })
    const r = (await nov()).inBase
    expect(r.income).toMatchObject({ total: 0, pending: { GBP: 100 } })
    expect(r.profit.pending).toEqual({ GBP: 100 })
  })
})

describe('withdrawal fees in the base', () => {
  it('into the base: at the withdrawal’s own rate, whatever the day’s rate', async () => {
    await fin.api().createWithdrawal({
      amount: 500,
      currency: 'USD',
      fee: 2,
      rate: 39.5,
      receivedCurrency: 'UAH',
      at: NOV10
    })
    const r = (await nov()).inBase
    expect(r.spent.total).toBe(79)
    expect(r.spent.parts).toEqual([{ currency: 'USD', amount: 2, inBase: 79 }])
    // A fee is spending, but not one of the categories.
    expect(r.byCategory).toEqual([])
  })

  it('into another currency: the fee at the day’s selling rate; no rate of the day — apart', async () => {
    await fin.api().createWithdrawal({
      amount: 100,
      currency: 'USD',
      fee: 3,
      rate: 0.9,
      receivedCurrency: 'EUR',
      at: NOV10
    })
    expect((await nov()).inBase.spent.total).toBe(120)
    days.clear()
    expect((await nov()).inBase.spent).toMatchObject({ total: 0, pending: { USD: 3 } })
  })

  it('a withdrawal into the base at rate 0 (not typed) takes the day’s rate', async () => {
    await fin.api().createWithdrawal({
      amount: 100,
      currency: 'USD',
      fee: 1,
      rate: 0,
      receivedCurrency: 'UAH',
      at: NOV10
    })
    expect((await nov()).inBase.spent.total).toBe(40)
  })
})

describe('connects and debt interest in the base', () => {
  it('connects bought in dollars: at the buying rate of their day, under «Конекти»', async () => {
    const plat = await v.api.platforms.create({ name: 'Upwork', currency: 'USD' })
    await v.api.credits.add({
      platformId: plat.id,
      kind: 'purchase',
      amount: 10,
      cost: 1.5,
      at: NOV10
    })
    const r = (await nov()).inBase
    expect(r.spent.total).toBe(61.5)
    expect(r.byCategory).toEqual([
      {
        category: 'connects',
        money: {
          base: 'UAH',
          total: 61.5,
          parts: [{ currency: 'USD', amount: 1.5, inBase: 61.5 }],
          pending: {}
        }
      }
    ])
  })

  it('interest of a dollar debt is spending at the buying rate; the principal is not', async () => {
    const api = fin.debts.api()
    const d = await api.create({
      title: 'Позика',
      kind: 'other',
      currency: 'USD',
      startBalance: 1000,
      startAt: at(2026, 11, 1)
    })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: NOV10, amount: 110, charge: 10 })
    const r = (await nov()).inBase
    expect(r.spent.total).toBe(410)
    expect(r.byCategory.map((c) => c.category)).toEqual(['interest'])
    // A day without a rate: the interest waits apart.
    days.clear()
    expect((await nov()).inBase.spent).toMatchObject({ total: 0, pending: { USD: 10 } })
  })

  it('interest of «Мені винні» is no spending in the base either', async () => {
    const api = fin.debts.api()
    const d = await api.create({
      title: 'Другу',
      kind: 'plain',
      direction: 'owed',
      currency: 'USD',
      startBalance: 1000,
      startAt: at(2026, 11, 1)
    })
    await api.addEntry({ debtId: d.id, kind: 'interest', at: NOV10, amount: 10 })
    expect((await nov()).inBase.spent.total).toBe(0)
    expect((await nov()).inBase.income.total).toBe(0)
  })
})

describe('«Надійшло» of a withdrawal', () => {
  it('empty — (amount − fee) × rate, rounded to kopecks; a fee bigger than the amount gives 0, not a minus', async () => {
    const api = fin.api()
    const w = await api.createWithdrawal({
      amount: 100.33,
      currency: 'USD',
      fee: 1.1,
      rate: 41.37,
      at: NOV10
    })
    expect(w.received).toBe(4105.15)
    const over = await api.createWithdrawal({
      amount: 5,
      currency: 'USD',
      fee: 7,
      rate: 41,
      at: NOV10
    })
    expect(over.received).toBe(0)
  })

  it('typed by hand — kept; a change of the amount, fee or rate works it out again', async () => {
    const api = fin.api()
    const w = await api.createWithdrawal({
      amount: 100,
      currency: 'USD',
      fee: 0,
      rate: 41,
      received: 4000,
      at: NOV10
    })
    expect(w.received).toBe(4000)
    expect((await api.updateWithdrawal({ id: w.id, patch: { note: 'Monobank' } })).received).toBe(
      4000
    )
    expect((await api.updateWithdrawal({ id: w.id, patch: { fee: 1 } })).received).toBe(4059)
    expect(
      (await api.updateWithdrawal({ id: w.id, patch: { rate: 42, received: 4100 } })).received
    ).toBe(4100)
    // Cleared — worked out again.
    expect((await api.updateWithdrawal({ id: w.id, patch: { received: null } })).received).toBe(
      4158
    )
  })
})
