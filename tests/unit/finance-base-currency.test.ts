/**
 * Sums of several currencies as one number in the base currency, each amount at the rate of its own day: the pure
 * conversion (convert.ts), migration 0034 (rate columns, the day table, the reset triggers), the month report and
 * the background filling of the days (a past day — the NBU of that date; offline — later). Not a single real request:
 * every transport here is a fake.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { DayRateStore } from '@main/services/rates/day-store'
import { DayRatesService } from '@main/services/rates/days'
import { nbuDayUrl } from '@main/services/rates/sources'
import { RatesNetworkError, type RatesTransport } from '@main/services/rates/transport'
import type { ExchangeRate } from '@shared/domain/exchange-rates'
import {
  baseMinus,
  BaseTally,
  dayRate,
  livingRows,
  localDay,
  RateBook
} from '@shared/domain/finance'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')
const at = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime()
const DEC12 = at(2026, 12, 12)

const nbu = (usd: number, eur = 44.8): { cc: string; rate: number }[] => [
  { cc: 'USD', rate: usd },
  { cc: 'EUR', rate: eur },
  { cc: 'PLN', rate: 10.3 },
  { cc: 'GBP', rate: 52.6 }
]

describe('convert.ts', () => {
  const day = [
    { currency: 'USD', sell: 41.2, buy: 41.6 },
    { currency: 'EUR', sell: 44.5, buy: 45.1 }
  ]

  it('a day’s rate: selling and buying in UAH, and crossed through UAH for another base', () => {
    expect(dayRate(day, 'USD', 'UAH', 'sell')).toBe(41.2)
    expect(dayRate(day, 'USD', 'UAH', 'buy')).toBe(41.6)
    expect(dayRate(day, 'UAH', 'UAH', 'buy')).toBe(1)
    // 1 EUR sold for UAH buys 44.5 / 41.6 USD; 1 EUR bought costs 45.1 UAH = 45.1 / 41.2 USD.
    expect(dayRate(day, 'EUR', 'USD', 'sell')).toBeCloseTo(44.5 / 41.6, 6)
    expect(dayRate(day, 'EUR', 'USD', 'buy')).toBeCloseTo(45.1 / 41.2, 6)
    // UAH into a USD base.
    expect(dayRate(day, 'UAH', 'USD', 'sell')).toBeCloseTo(1 / 41.6, 6)
    expect(dayRate(day, 'GBP', 'UAH', 'sell')).toBeNull()
  })

  it('the record’s own rate wins when it is against this base; else the rate of its day; else none', () => {
    const book = new RateBook('UAH', new Map([['2026-12-12', day]]))
    expect(book.rate('USD', DEC12, 'buy')).toBe(41.6)
    expect(book.rate('USD', DEC12, 'buy', { rateToBase: 40, rateBase: 'UAH' })).toBe(40)
    // Fixed against another base: the day's rate instead.
    expect(book.rate('USD', DEC12, 'buy', { rateToBase: 0.9, rateBase: 'EUR' })).toBe(41.6)
    expect(book.rate('USD', at(2026, 12, 11), 'buy')).toBeNull()
    expect(book.rate('UAH', at(2020, 1, 1), 'buy')).toBe(1)
    expect(book.row(5, 'USD', DEC12, 'buy')).toEqual({
      base: 'UAH',
      amount: 208,
      rate: 41.6,
      day: '2026-12-12'
    })
    expect(book.row(5, 'UAH', DEC12, 'buy')).toBeUndefined()
  })

  it('profit: 8 000 ₴ in, 5 $ out at 41,5 → 7 792,50 ₴; the breakdown keeps each currency', () => {
    const income = new BaseTally('UAH').add(8000, 'UAH', 1).money()
    const spent = new BaseTally('UAH').add(5, 'USD', 41.5).money()
    const profit = baseMinus(income, spent)
    expect(profit.total).toBe(7792.5)
    expect(profit.parts).toEqual([
      { currency: 'UAH', amount: 8000, inBase: 8000 },
      { currency: 'USD', amount: -5, inBase: -207.5 }
    ])
    expect(profit.pending).toEqual({})
  })

  it('an amount without a rate is never mixed into the number: it stays apart', () => {
    const spent = new BaseTally('UAH').add(100, 'UAH', 1).add(5, 'USD', null).money()
    expect(spent.total).toBe(100)
    expect(spent.pending).toEqual({ USD: 5 })
    const profit = baseMinus(new BaseTally('UAH').add(8000, 'UAH', 1).money(), spent)
    expect(profit.total).toBe(7900)
    expect(profit.pending).toEqual({ USD: -5 })
  })

  it('a base other than UAH: amounts in it count as they are', () => {
    const m = new BaseTally('USD')
      .add(100, 'USD', 1)
      .add(4150, 'UAH', 1 / 41.5)
      .money()
    expect(m.total).toBe(200)
  })

  it('«На життя»: a limit in the base takes other currencies at their day’s rate, the limit stays', () => {
    const limits = [
      {
        id: 'l',
        category: 'fun' as const,
        currency: 'UAH' as const,
        amount: 1000,
        createdAt: 0,
        updatedAt: 0
      }
    ]
    const rows = livingRows(
      limits,
      [
        { category: 'fun', currency: 'UAH', amount: 300, subscriptionId: null },
        {
          category: 'fun',
          currency: 'USD',
          amount: 5,
          subscriptionId: null,
          inBase: { base: 'UAH', amount: 207.5, rate: 41.5, day: '2026-12-12' }
        },
        {
          category: 'fun',
          currency: 'EUR',
          amount: 2,
          subscriptionId: null,
          inBase: { base: 'UAH', amount: null, rate: null, day: '2026-12-12' }
        }
      ],
      'UAH'
    )
    expect(rows[0]).toMatchObject({
      limit: 1000,
      spent: 507.5,
      converted: { USD: 5 },
      otherCurrencies: { EUR: 2 }
    })
  })
})

describe('the NBU of a past day', () => {
  it('asks only a date of the fixed host', () => {
    expect(nbuDayUrl('2026-12-01')).toBe(
      'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?date=20261201&json'
    )
    expect(() => nbuDayUrl('2026-12-01&x=1')).toThrow()
  })
})

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('migration 0034: record rates', () => {
  it('adds the columns and the day table; nothing that was there changes', () => {
    const old = join(v.dir, 'old-migrations')
    cpSync(MIGRATIONS, old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0034')
    writeFileSync(journalFile, JSON.stringify(journal))
    const file = join(v.dir, 'upgrade.db')
    const before = new DbContext(file, old)
    before.open()
    before.sqlite
      .prepare(
        `INSERT INTO expenses (id, title, amount, currency, category, at, note, created_at)
         VALUES ('e1', 'Хостинг', 5, 'USD', 'software', ?, '', 1), ('e2', 'Кава', 80, 'UAH', 'fun', ?, '', 1)`
      )
      .run(DEC12, DEC12)
    before.sqlite
      .prepare(
        `INSERT INTO incomes (id, title, amount, currency, kind, at, note, created_at, updated_at)
         VALUES ('i1', 'Зарплата', 8000, 'UAH', 'salary', ?, '', 1, 1)`
      )
      .run(DEC12)
    const dump = (db: DbContext): unknown => [
      db.sqlite.prepare('SELECT id, amount, currency, at FROM expenses ORDER BY id').all(),
      db.sqlite.prepare('SELECT id, amount, currency, at FROM incomes').all()
    ]
    const was = dump(before)
    before.close()

    v.db.close()
    copyFileSync(file, join(v.dir, 'vault.db'))
    v.db.open()
    expect(dump(v.db)).toEqual(was)
    // No network in a migration: the old rows wait for their rate.
    expect(
      v.db.sqlite.prepare('SELECT rate_to_base, rate_base FROM expenses ORDER BY id').all()
    ).toEqual([
      { rate_to_base: null, rate_base: null },
      { rate_to_base: null, rate_base: null }
    ])
    expect(new DayRateStore(v.db).all().size).toBe(0)
  })

  it('a new currency or another day clears the fixed rate; other changes keep it', () => {
    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
    const api = fin.api()
    const e = api.createExpense({ title: 'Хостинг', amount: 5, currency: 'USD', at: DEC12 })
    return e.then(async (row) => {
      const rate = (): unknown =>
        v.db.sqlite.prepare('SELECT rate_to_base AS r FROM expenses WHERE id = ?').get(row.id)
      const fix = (): void => {
        v.db.sqlite
          .prepare("UPDATE expenses SET rate_to_base = 41.5, rate_base = 'UAH' WHERE id = ?")
          .run(row.id)
      }
      fix()
      await api.updateExpense({ id: row.id, patch: { amount: 6, title: 'Хостинг і домен' } })
      expect(rate()).toEqual({ r: 41.5 })
      await api.updateExpense({ id: row.id, patch: { currency: 'EUR' } })
      expect(rate()).toEqual({ r: null })
      fix()
      await api.updateExpense({ id: row.id, patch: { at: at(2026, 12, 1) } })
      expect(rate()).toEqual({ r: null })
    })
  })
})

describe('the month in the base currency', () => {
  const book = (
    days: Map<string, { currency: string; sell: number; buy: number }[]>
  ): FinanceModule =>
    new FinanceModule(v.m, new FreelanceModule(v.m, v.crm), {
      autoRates: () => [],
      days: () => days
    })

  it('8 000 ₴ income and 5 $ expense at 41,5: profit 7 792,50 ₴ (not 8 000 ₴ and −5 $)', async () => {
    const fin = book(new Map([['2026-12-12', [{ currency: 'USD', sell: 41.5, buy: 41.5 }]]]))
    const api = fin.api()
    await api.createIncome({ title: 'Зарплата', amount: 8000, currency: 'UAH', at: DEC12 })
    await api.createExpense({
      title: 'Хостинг',
      amount: 5,
      currency: 'USD',
      category: 'software',
      at: DEC12
    })
    const r = await api.month({ month: '2026-12' })
    // The sums by currency stay as they were.
    expect(r.profit).toEqual({ UAH: 8000, USD: -5 })
    expect(r.inBase.base).toBe('UAH')
    expect(r.inBase.income.total).toBe(8000)
    expect(r.inBase.spent.total).toBe(207.5)
    expect(r.inBase.profit.total).toBe(7792.5)
    expect(r.inBase.profit.pending).toEqual({})
    expect(r.inBase.byCategory).toEqual([
      {
        category: 'software',
        money: {
          base: 'UAH',
          total: 207.5,
          parts: [{ currency: 'USD', amount: 5, inBase: 207.5 }],
          pending: {}
        }
      }
    ])
    const [exp] = await api.expenses({ from: at(2026, 12, 1), to: at(2026, 12, 31) })
    expect(exp.inBase).toEqual({ base: 'UAH', amount: 207.5, rate: 41.5, day: '2026-12-12' })
  })

  it('sums in the base currency alone are what they were; a day without a rate stays apart', async () => {
    const fin = book(new Map())
    const api = fin.api()
    await api.createIncome({ title: 'Зарплата', amount: 8000, currency: 'UAH', at: DEC12 })
    await api.createExpense({ title: 'Кава', amount: 80, currency: 'UAH', at: DEC12 })
    await api.createExpense({ title: 'Хостинг', amount: 5, currency: 'USD', at: DEC12 })
    const r = await api.month({ month: '2026-12' })
    expect(r.inBase.income.total).toBe(8000)
    expect(r.inBase.spent.total).toBe(80)
    expect(r.inBase.spent.pending).toEqual({ USD: 5 })
    expect(r.inBase.profit.total).toBe(7920)
    expect(r.inBase.profit.pending).toEqual({ USD: -5 })
  })

  it('months of different days count each at their own rate; a record keeps the rate fixed on it', async () => {
    const days = new Map([
      ['2026-11-10', [{ currency: 'USD', sell: 40, buy: 40 }]],
      ['2026-12-12', [{ currency: 'USD', sell: 42, buy: 42 }]]
    ])
    const fin = book(days)
    const api = fin.api()
    await api.createExpense({ title: 'A', amount: 10, currency: 'USD', at: at(2026, 11, 10) })
    await api.createExpense({ title: 'B', amount: 10, currency: 'USD', at: DEC12 })
    expect((await api.month({ month: '2026-11' })).inBase.spent.total).toBe(400)
    expect((await api.month({ month: '2026-12' })).inBase.spent.total).toBe(420)
    expect(fin.recordRates.stamp(fin.book())).toBe(2)
    // The day's rate kept elsewhere changes nothing for a record that has its own.
    days.set('2026-12-12', [{ currency: 'USD', sell: 50, buy: 50 }])
    expect((await api.month({ month: '2026-12' })).inBase.spent.total).toBe(420)
    expect(fin.recordRates.neededDays(fin.book())).toEqual([])
  })

  it('a base other than UAH (USD): hryvnias are crossed at their day’s rate', async () => {
    const fin = book(new Map([['2026-12-12', [{ currency: 'USD', sell: 41.5, buy: 41.5 }]]]))
    const api = fin.api()
    await fin.plans.api().setAssumptions({ baseCurrency: 'USD' })
    await api.createIncome({ title: 'Зарплата', amount: 8300, currency: 'UAH', at: DEC12 })
    await api.createExpense({ title: 'Хостинг', amount: 5, currency: 'USD', at: DEC12 })
    const r = await api.month({ month: '2026-12' })
    expect(r.inBase.base).toBe('USD')
    expect(r.inBase.income.total).toBe(200)
    expect(r.inBase.profit.total).toBe(195)
  })
})

describe('filling in the days', () => {
  const NOW = at(2026, 12, 14)
  const setup = (
    transport: RatesTransport,
    latest: ExchangeRate[] = []
  ): { fin: FinanceModule; days: DayRateStore; svc: DayRatesService; changed: () => number } => {
    const days = new DayRateStore(v.db)
    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm), {
      autoRates: () => [],
      days: () => days.all()
    })
    let n = 0
    const svc = new DayRatesService({
      latest: () => latest,
      days,
      transport,
      mode: 'quiet',
      enabled: () => true,
      needed: () => fin.recordRates.neededDays(fin.book()),
      stamp: () => fin.recordRates.stamp(fin.book()),
      changed: () => n++,
      now: () => NOW
    })
    return { fin, days, svc, changed: () => n }
  }

  it('a past day — the NBU of that date, kept once and fixed on the record', async () => {
    const asked: (string | undefined)[] = []
    const { fin, days, svc, changed } = setup(async (source, _s, day) => {
      asked.push(`${source}:${day}`)
      return { status: 200, body: nbu(41.5) }
    })
    const e = await fin
      .api()
      .createExpense({ title: 'Хостинг', amount: 5, currency: 'USD', at: DEC12 })
    expect(await svc.fill()).toBe(1)
    expect(asked).toEqual(['nbu:2026-12-12'])
    expect(days.all().get('2026-12-12')).toContainEqual({ currency: 'USD', sell: 41.5, buy: 41.5 })
    expect(
      v.db.sqlite.prepare('SELECT rate_to_base, rate_base FROM expenses WHERE id = ?').get(e.id)
    ).toEqual({ rate_to_base: 41.5, rate_base: 'UAH' })
    expect(changed()).toBe(1)
    // Kept: never asked again.
    expect(await svc.fill()).toBe(0)
    expect(asked).toHaveLength(1)
  })

  it('offline — nothing is fixed and nothing counted as 0; the next run asks again', async () => {
    let online = false
    const { fin, svc } = setup(async () => {
      if (!online) throw new RatesNetworkError('offline')
      return { status: 200, body: nbu(41.5) }
    })
    await fin.api().createExpense({ title: 'Хостинг', amount: 5, currency: 'USD', at: DEC12 })
    expect(await svc.fill()).toBe(0)
    expect((await fin.api().month({ month: '2026-12' })).inBase.spent.pending).toEqual({ USD: 5 })
    online = true
    expect(await svc.fill()).toBe(1)
    const r = await fin.api().month({ month: '2026-12' })
    expect(r.inBase.spent).toMatchObject({ total: 207.5, pending: {} })
  })

  it('today — the bank’s latest rate of today, without a request', async () => {
    const asked: string[] = []
    const { fin, svc } = setup(
      async (s, _x, d) => {
        asked.push(`${s}:${d}`)
        return { status: 503, body: null }
      },
      [{ currency: 'USD', sell: 41.2, buy: 41.6, source: 'monobank', fetchedAt: NOW - 3600_000 }]
    )
    await fin.api().createExpense({ title: 'Кава', amount: 5, currency: 'USD', at: NOW })
    svc.afterChange()
    expect(asked).toEqual([])
    const [e] = await fin.api().expenses({ from: NOW - 3600_000 * 24, to: NOW + 3600_000 })
    expect(e.inBase).toEqual({ base: 'UAH', amount: 208, rate: 41.6, day: localDay(NOW) })
  })

  it('connects and withdrawal fees in a foreign currency need the rate of their day too', async () => {
    const { fin } = setup(async () => ({ status: 200, body: nbu(41.5) }))
    const plat = await v.api.platforms.create({ name: 'Upwork', currency: 'USD' })
    await v.api.credits.add({
      platformId: plat.id,
      kind: 'purchase',
      amount: 10,
      cost: 1.5,
      at: DEC12
    })
    expect(fin.recordRates.neededDays(fin.book())).toEqual(['2026-12-12'])
  })
})
