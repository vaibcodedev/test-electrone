/**
 * Sums in the base currency at their edges: rates that are 0, negative or not a number, sums of a kopeck and of
 * millions, how the total is rounded against the rows, the kept day rates (written once, nonsense skipped), the reset
 * triggers of incomes and paid stages, and which records get a fixed rate (never a client's mark or an unpaid stage).
 * No network: rates are put in by hand.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { DayRateStore } from '@main/services/rates/day-store'
import {
  basePlus,
  BaseTally,
  dayRate,
  emptyBase,
  hasForeign,
  hasPending,
  isEmptyBase,
  localDay,
  RateBook
} from '@shared/domain/finance'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()
const DEC12 = at(2026, 12, 12)
const USD = (sell: number, buy = sell): { currency: string; sell: number; buy: number } => ({
  currency: 'USD',
  sell,
  buy
})

describe('dayRate and RateBook: rates that are no rates', () => {
  it('a zero or NaN price of the day is no rate (null), never a 0 that would hide the amount', () => {
    expect(dayRate([USD(0, 0)], 'USD', 'UAH', 'sell')).toBeNull()
    expect(dayRate([USD(NaN, NaN)], 'USD', 'UAH', 'buy')).toBeNull()
    // The base's own price of 0: nothing can be crossed through it.
    expect(dayRate([USD(41, 41), { currency: 'EUR', sell: 0, buy: 0 }], 'USD', 'EUR', 'sell')).toBe(
      null
    )
  })

  it('a record’s own rate of 0 or below is ignored: the day’s rate counts instead', () => {
    const book = new RateBook('UAH', new Map([['2026-12-12', [USD(41.5)]]]))
    expect(book.rate('USD', DEC12, 'buy', { rateToBase: 0, rateBase: 'UAH' })).toBe(41.5)
    expect(book.rate('USD', DEC12, 'buy', { rateToBase: -3, rateBase: 'UAH' })).toBe(41.5)
    expect(book.rate('USD', DEC12, 'buy', { rateToBase: null, rateBase: 'UAH' })).toBe(41.5)
    // No rate of the day either: none at all, never 0.
    expect(
      new RateBook('UAH').row(5, 'USD', DEC12, 'buy', { rateToBase: 0, rateBase: 'UAH' })
    ).toEqual({ base: 'UAH', amount: null, rate: null, day: '2026-12-12' })
  })

  it('the day of a record is its local day: 00:30 belongs to that day, not to the day before', () => {
    const book = new RateBook(
      'UAH',
      new Map([
        ['2026-12-11', [USD(40)]],
        ['2026-12-12', [USD(42)]]
      ])
    )
    expect(localDay(at(2026, 12, 12, 0) + 30 * 60_000)).toBe('2026-12-12')
    expect(book.rate('USD', at(2026, 12, 12, 0) + 30 * 60_000, 'sell')).toBe(42)
    expect(book.rate('USD', at(2026, 12, 11, 23) + 59 * 60_000, 'sell')).toBe(40)
  })

  it('a cross rate keeps 6 decimals (a kopeck of a big sum is not lost)', () => {
    const r = dayRate(
      [USD(41.2, 41.6), { currency: 'EUR', sell: 44.5, buy: 45.1 }],
      'EUR',
      'USD',
      'sell'
    )
    expect(r).toBe(1.069712)
  })
})

describe('BaseTally: sums and rounding', () => {
  it('an amount of 0 or NaN adds nothing (no part, no pending)', () => {
    const m = new BaseTally('UAH')
      .add(0, 'USD', 41)
      .add(NaN, 'USD', null)
      .add(0, 'EUR', null)
      .money()
    expect(m).toEqual(emptyBase('UAH'))
    expect(isEmptyBase(m)).toBe(true)
  })

  it('the total is rounded once from the exact sum, not from rows rounded one by one', () => {
    // Three kopecks of a dollar at 41,555: each row reads 0,42 ₴, but the total is 1,25 ₴ (1,24665), not 1,26.
    const book = new RateBook('UAH', new Map([['2026-12-12', [USD(41.555)]]]))
    const rows = [1, 2, 3].map(() => book.row(0.01, 'USD', DEC12, 'buy')!)
    expect(rows.map((r) => r.amount)).toEqual([0.42, 0.42, 0.42])
    const tally = new BaseTally('UAH')
    for (const r of rows) tally.add(0.01, 'USD', r.rate)
    const m = tally.money()
    expect(m.total).toBe(1.25)
    expect(m.parts).toEqual([{ currency: 'USD', amount: 0.03, inBase: 1.25 }])
  })

  it('float sums of kopecks come out exact (0,1 + 0,2 = 0,3)', () => {
    const m = new BaseTally('UAH').add(0.1, 'UAH', 1).add(0.2, 'UAH', 1).money()
    expect(m.total).toBe(0.3)
    expect(m.parts[0].amount).toBe(0.3)
  })

  it('millions at a big rate stay exact to the kopeck; a kopeck at a tiny rate rounds to 0 but is still a part', () => {
    const big = new BaseTally('UAH').add(999_999.99, 'GBP', 999.99).money()
    expect(big.total).toBe(999_989_990)
    const tiny = new BaseTally('UAH').add(0.01, 'USD', 0.0001).money()
    expect(tiny.total).toBe(0)
    // The money came — the breakdown says so, even if it is less than a kopeck in the base.
    expect(tiny.parts).toEqual([{ currency: 'USD', amount: 0.01, inBase: 0 }])
    expect(hasForeign(tiny)).toBe(true)
  })

  it('pending below half a kopeck is dropped; amounts that cancel out leave no part', () => {
    const m = new BaseTally('UAH')
      .add(0.001, 'USD', null)
      .add(5, 'EUR', 45)
      .add(-5, 'EUR', 45)
      .money()
    expect(m.pending).toEqual({})
    expect(m.parts).toEqual([])
    expect(hasPending(m)).toBe(false)
  })

  it('parts go biggest first by their value in the base, a refund (minus) by its size', () => {
    const m = new BaseTally('UAH').add(100, 'UAH', 1).add(-10, 'USD', 41).add(1, 'EUR', 45).money()
    expect(m.parts.map((p) => p.currency)).toEqual(['USD', 'UAH', 'EUR'])
    expect(m.total).toBe(-265)
  })

  it('basePlus adds totals, parts and pending of each currency', () => {
    const a = new BaseTally('UAH').add(100, 'UAH', 1).add(2, 'USD', null).money()
    const b = new BaseTally('UAH').add(1, 'USD', 41).add(3, 'USD', null).money()
    expect(basePlus(a, b)).toEqual({
      base: 'UAH',
      total: 141,
      parts: [
        { currency: 'UAH', amount: 100, inBase: 100 },
        { currency: 'USD', amount: 1, inBase: 41 }
      ],
      pending: { USD: 5 }
    })
    expect(basePlus(emptyBase('UAH'))).toEqual(emptyBase('UAH'))
  })

  it('isEmptyBase / hasForeign / hasPending of nothing', () => {
    expect(isEmptyBase(undefined)).toBe(true)
    expect(hasForeign(undefined)).toBe(false)
    expect(hasPending(undefined)).toBe(false)
    const uah = new BaseTally('UAH').add(5, 'UAH', 1).money()
    expect(hasForeign(uah)).toBe(false)
    expect(hasForeign(new BaseTally('UAH').add(5, 'USD', null).money())).toBe(true)
  })
})

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

describe('exchange_rate_days', () => {
  it('a day is written once: a second answer for it changes nothing', () => {
    const store = new DayRateStore(v.db)
    store.put('2026-12-12', [{ currency: 'USD', sell: 41.5, buy: 41.5 }], 'nbu', 1)
    store.put('2026-12-12', [{ currency: 'USD', sell: 50, buy: 50 }], 'monobank', 2)
    expect(store.all().get('2026-12-12')).toEqual([{ currency: 'USD', sell: 41.5, buy: 41.5 }])
    // Another currency of the same day is still added.
    store.put('2026-12-12', [{ currency: 'EUR', sell: 44, buy: 44 }], 'nbu', 3)
    expect(store.all().get('2026-12-12')).toHaveLength(2)
    expect(store.days()).toEqual(new Set(['2026-12-12']))
  })

  it('not a day, or nothing to keep — nothing written; rows of 0, below 0 or of an unknown currency are skipped', () => {
    const store = new DayRateStore(v.db)
    store.put('12.12.2026', [{ currency: 'USD', sell: 41, buy: 41 }], 'nbu', 1)
    store.put('2026-12-13', [], 'nbu', 1)
    expect(store.days().size).toBe(0)
    const ins = v.db.sqlite.prepare(
      `INSERT INTO exchange_rate_days (day, currency, sell, buy, source, fetched_at) VALUES (?, ?, ?, ?, 'nbu', 1)`
    )
    ins.run('2026-12-01', 'USD', 0, 41)
    ins.run('2026-12-01', 'EUR', -1, -1)
    ins.run('2026-12-01', 'AUD', 29, 29)
    ins.run('2026-12-01', 'PLN', 10.3, 10.3)
    expect(store.all().get('2026-12-01')).toEqual([{ currency: 'PLN', sell: 10.3, buy: 10.3 }])
  })
})

describe('the rate fixed on records', () => {
  const fin = (
    days: Map<string, { currency: string; sell: number; buy: number }[]>
  ): FinanceModule =>
    new FinanceModule(v.m, new FreelanceModule(v.m, v.crm), {
      autoRates: () => [],
      days: () => days
    })
  const rateOf = (table: string, id: string): unknown =>
    v.db.sqlite
      .prepare(`SELECT rate_to_base AS r, rate_base AS b FROM ${table} WHERE id = ?`)
      .get(id)

  it('an income: a new date or currency clears the rate; a new amount or title keeps it', async () => {
    const f = fin(new Map([['2026-12-12', [USD(41.2, 41.6)]]]))
    const inc = await f
      .api()
      .createIncome({ title: 'Гонорар', amount: 100, currency: 'USD', at: DEC12 })
    expect(f.recordRates.stamp(f.book())).toBe(1)
    // An income is money that came in: the selling price.
    expect(rateOf('incomes', inc.id)).toEqual({ r: 41.2, b: 'UAH' })
    await f.api().updateIncome({ id: inc.id, patch: { amount: 120, title: 'Гонорар за грудень' } })
    expect(rateOf('incomes', inc.id)).toEqual({ r: 41.2, b: 'UAH' })
    await f.api().updateIncome({ id: inc.id, patch: { at: at(2026, 12, 11) } })
    expect(rateOf('incomes', inc.id)).toEqual({ r: null, b: null })
    await f.api().updateIncome({ id: inc.id, patch: { at: DEC12 } })
    f.recordRates.stamp(f.book())
    await f.api().updateIncome({ id: inc.id, patch: { currency: 'EUR' } })
    expect(rateOf('incomes', inc.id)).toEqual({ r: null, b: null })
  })

  it('a paid stage: another payment day clears the rate; an expected stage is never rated', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(2026, 12, 14))
    const f = fin(new Map([['2026-12-12', [USD(41.2, 41.6)]]]))
    const p = await v.api.projects.create({ title: 'Сайт', billing: 'hourly', currency: 'USD' })
    const pay = v.crm.paymentsApi()
    const expected = await pay.create({ projectId: p.id, amount: 50, currency: 'USD' })
    const paid = await pay.create({
      projectId: p.id,
      amount: 100,
      currency: 'USD',
      status: 'paid',
      paidAt: DEC12
    })
    // Only the paid one: an expected stage is no money yet.
    expect(f.recordRates.stamp(f.book())).toBe(1)
    expect(rateOf('payments', paid.id)).toEqual({ r: 41.2, b: 'UAH' })
    expect(rateOf('payments', expected.id)).toEqual({ r: null, b: null })
    await pay.update({ id: paid.id, patch: { note: 'Перший етап' } })
    expect(rateOf('payments', paid.id)).toEqual({ r: 41.2, b: 'UAH' })
    await pay.update({ id: paid.id, patch: { paidAt: at(2026, 12, 10) } })
    expect(rateOf('payments', paid.id)).toEqual({ r: null, b: null })
    // A day without a kept rate: still waiting, and the day is asked for.
    expect(f.recordRates.stamp(f.book())).toBe(0)
    expect(f.recordRates.neededDays(f.book())).toEqual(['2026-12-10'])
  })

  it('a client’s mark is never rated (it is no money of mine) and never asks for a day', async () => {
    const f = fin(new Map())
    const api = f.api()
    const sub = await api.createSubscription({
      title: 'Сервер клієнта',
      amount: 50,
      currency: 'USD',
      billingDay: 5,
      ownExpense: false
    })
    await api.setSubscriptionPaid({ id: sub.id, month: '2026-11', paid: true })
    expect(f.recordRates.neededDays(f.book())).toEqual([])
  })

  it('records in the base currency need no rate and no day', async () => {
    const f = fin(new Map())
    await f.api().createExpense({ title: 'Кава', amount: 80, currency: 'UAH', at: DEC12 })
    await f.api().createIncome({ title: 'Зарплата', amount: 8000, currency: 'UAH', at: DEC12 })
    expect(f.recordRates.neededDays(f.book())).toEqual([])
    expect(f.recordRates.stamp(f.book())).toBe(0)
  })

  it('another base currency: a rate fixed against the old one is fixed again against the new one', async () => {
    const f = fin(new Map([['2026-12-12', [USD(41.5), { currency: 'EUR', sell: 45, buy: 45 }]]]))
    const e = await f
      .api()
      .createExpense({ title: 'Хостинг', amount: 10, currency: 'EUR', at: DEC12 })
    f.recordRates.stamp(f.book())
    expect(rateOf('expenses', e.id)).toEqual({ r: 45, b: 'UAH' })
    await f.plans.api().setAssumptions({ baseCurrency: 'USD' })
    expect(f.recordRates.stamp(f.book())).toBe(1)
    // Buying 1 EUR costs 45 ₴, 1 $ brings 41,5 ₴.
    expect(rateOf('expenses', e.id)).toEqual({ r: 1.084337, b: 'USD' })
  })

  it('the days still needed come newest first, each once', async () => {
    const f = fin(new Map())
    for (const d of [1, 12, 5, 12])
      await f.api().createExpense({ title: 'x', amount: 1, currency: 'USD', at: at(2026, 12, d) })
    expect(f.recordRates.neededDays(f.book())).toEqual(['2026-12-12', '2026-12-05', '2026-12-01'])
  })
})
