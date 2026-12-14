/**
 * «Курси валют»: reading monobank's and the NBU's answers (their real shapes), crossing through UAH for a base that is
 * not the hryvnia, the latest rate per currency in `exchange_rates`, the order person → bank → withdrawal in the plans,
 * and the schedule (never more often than the bank renews its list, quiet when offline, nothing in «Тестовий режим» or
 * while switched off). Not a single real request: every transport here is a fake.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pairRate, ratesIn, type ExchangeRate } from '@shared/domain/exchange-rates'
import { forecastPlans } from '@shared/domain/plan-engine'
import { rateMissing, resolveRates } from '@shared/domain/plan-engine/rates'
import { DEFAULT_PLAN_SETTINGS, type PlanContext, type PlanSettings } from '@shared/domain/plans'
import { parseMonobank, parseNbu } from '@main/services/rates/sources'
import {
  FIRST_TICK_MS,
  MIN_GAP_MS,
  RatesService,
  STALE_MS,
  TICK_MS,
  type RatesMode as Mode
} from '@main/services/rates'
import { ExchangeRateStore } from '@main/services/rates/store'
import type { RatesTransport as Transport } from '@main/services/rates/transport'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

/** monobank's answer as it comes (14.12.2026): buy/sell for USD and EUR, a cross rate for GBP and PLN, a USD→EUR pair. */
const MONOBANK = [
  { currencyCodeA: 840, currencyCodeB: 980, date: 1797239173, rateBuy: 45.16, rateSell: 45.5602 },
  { currencyCodeA: 978, currencyCodeB: 980, date: 1797239173, rateBuy: 48.65, rateSell: 49.351 },
  { currencyCodeA: 978, currencyCodeB: 840, date: 1797230406, rateBuy: 1.075, rateSell: 1.085 },
  { currencyCodeA: 826, currencyCodeB: 980, date: 1797244009, rateCross: 59.2032 },
  { currencyCodeA: 985, currencyCodeB: 980, date: 1797244013, rateCross: 11.0445 },
  { currencyCodeA: 36, currencyCodeB: 980, date: 1797244013, rateCross: 29.1 }
]

/** The NBU's answer (the same day). */
const NBU = [
  { r030: 826, txt: 'Фунт стерлінгів', rate: 58.6353, cc: 'GBP', exchangedate: '14.12.2026' },
  {
    r030: 840,
    txt: 'Долар США',
    rate: 45.2412,
    cc: 'USD',
    exchangedate: '14.12.2026',
    special: 'N'
  },
  { r030: 978, txt: 'Євро', rate: 48.9931, cc: 'EUR', exchangedate: '14.12.2026' },
  { r030: 985, txt: 'Злотий', rate: 10.9524, cc: 'PLN', exchangedate: '14.12.2026' }
]

const T = new Date(2026, 11, 14, 12).getTime()

const rate = (r: Partial<ExchangeRate> & Pick<ExchangeRate, 'currency'>): ExchangeRate => ({
  sell: 1,
  buy: 1,
  source: 'monobank',
  fetchedAt: T,
  ...r
})

describe('reading the banks', () => {
  it('monobank: selling at the bank’s buying price, buying at its selling one; a cross rate for both', () => {
    expect(parseMonobank(MONOBANK)).toEqual([
      { currency: 'USD', sell: 45.16, buy: 45.5602 },
      { currency: 'EUR', sell: 48.65, buy: 49.351 },
      { currency: 'PLN', sell: 11.0445, buy: 11.0445 },
      { currency: 'GBP', sell: 59.2032, buy: 59.2032 }
    ])
  })

  it('monobank: swapped prices never make buying cheaper; nonsense is skipped', () => {
    expect(
      parseMonobank([
        { currencyCodeA: 840, currencyCodeB: 980, rateBuy: 27.2, rateSell: 27 },
        { currencyCodeA: 978, currencyCodeB: 980, rateBuy: -1, rateSell: 0 },
        { currencyCodeA: 985, currencyCodeB: 980, rateCross: 1e9 }
      ])
    ).toEqual([{ currency: 'USD', sell: 27, buy: 27.2 }])
    expect(parseMonobank({ errorDescription: 'Too many requests' })).toEqual([])
    expect(parseMonobank(null)).toEqual([])
  })

  it('NBU: one official price for selling and buying', () => {
    expect(parseNbu(NBU)).toEqual([
      { currency: 'USD', sell: 45.2412, buy: 45.2412 },
      { currency: 'EUR', sell: 48.9931, buy: 48.9931 },
      { currency: 'PLN', sell: 10.9524, buy: 10.9524 },
      { currency: 'GBP', sell: 58.6353, buy: 58.6353 }
    ])
    expect(parseNbu('<html>')).toEqual([])
  })
})

describe('crossing through UAH', () => {
  const bank = [
    rate({ currency: 'USD', sell: 40, buy: 42 }),
    rate({ currency: 'EUR', sell: 44, buy: 46, fetchedAt: T - 1000 })
  ]

  it('a pair: sold for UAH at the selling price, UAH spent on the other at its buying price', () => {
    expect(pairRate(bank, 'USD', 'UAH')).toBe(40)
    expect(pairRate(bank, 'UAH', 'USD')).toBeCloseTo(1 / 42, 6)
    expect(pairRate(bank, 'EUR', 'USD')).toBeCloseTo(44 / 42, 6)
    expect(pairRate(bank, 'USD', 'USD')).toBe(1)
    expect(pairRate(bank, 'GBP', 'UAH')).toBeNull()
  })

  it('base UAH: the bank’s own rates', () => {
    expect(ratesIn('UAH', bank)).toEqual([
      { currency: 'USD', sell: 40, buy: 42, source: 'monobank', at: T },
      { currency: 'EUR', sell: 44, buy: 46, source: 'monobank', at: T - 1000 }
    ])
  })

  it('base USD: EUR and UAH in dollars, buying dearer than selling, dated by the older rate', () => {
    const usd = ratesIn('USD', bank)
    const eur = usd.find((r) => r.currency === 'EUR')!
    expect(eur.sell).toBeCloseTo(44 / 42, 6)
    expect(eur.buy).toBeCloseTo(46 / 40, 6)
    expect(eur.at).toBe(T - 1000)
    const uah = usd.find((r) => r.currency === 'UAH')!
    expect(uah.sell).toBeCloseTo(1 / 42, 6)
    expect(uah.buy).toBeCloseTo(1 / 40, 6)
    // No rate of PLN or GBP: not invented.
    expect(usd.map((r) => r.currency).sort()).toEqual(['EUR', 'UAH'])
  })
})

describe('exchange_rates', () => {
  let v: Vault
  beforeEach(() => {
    v = openVault()
  })
  afterEach(() => v.close())

  it('starts empty; keeps only the latest rate per currency', () => {
    const store = new ExchangeRateStore(v.db)
    expect(store.all()).toEqual([])
    expect(store.newest()).toBeNull()
    store.put(parseMonobank(MONOBANK), 'monobank', T)
    store.put([{ currency: 'USD', sell: 46, buy: 46 }], 'nbu', T + 1000)
    const rows = store.all()
    expect(rows).toHaveLength(4)
    expect(rows.find((r) => r.currency === 'USD')).toEqual({
      currency: 'USD',
      sell: 46,
      buy: 46,
      source: 'nbu',
      fetchedAt: T + 1000
    })
    expect(rows.find((r) => r.currency === 'EUR')?.source).toBe('monobank')
    expect(store.newest()).toBe(T + 1000)
  })
})

/* ───────── the plans ───────── */

type CtxOver = Omit<Partial<PlanContext>, 'settings'> & { settings?: Partial<PlanSettings> }

function ctx(over: CtxOver = {}): PlanContext {
  const { settings, ...rest } = over
  return {
    now: T,
    month: '2026-12',
    settings: { ...DEFAULT_PLAN_SETTINGS, ...settings },
    regularIncomes: [],
    incomeHistory: [],
    withdrawalFees: [],
    lastRates: [],
    regularPayments: [],
    livingLimits: [],
    livingHistory: [],
    otherHistory: [],
    debts: [],
    owed: [],
    balances: [],
    current: { receivedRegular: [], paidRegular: [], livingSpent: [] },
    plans: [],
    ...rest
  }
}

const AUTO = [{ currency: 'USD' as const, sell: 45, buy: 45.5, source: 'monobank' as const, at: T }]
const LAST = [{ currency: 'USD' as const, rate: 44, at: T - 1000 }]

describe('which rate the plans count with', () => {
  it('the person’s own first, then the bank’s, then the latest withdrawal', () => {
    const buying = new Set(['USD' as const])
    const own = resolveRates(
      ctx({
        settings: { rates: [{ currency: 'USD', sell: 41, buy: 42 }] },
        autoRates: AUTO,
        lastRates: LAST
      }),
      ['USD'],
      buying
    )[0]
    expect(own).toMatchObject({ sell: 41, buy: 42, sellFrom: 'set', buyFrom: 'set' })
    // «Скинути до автоматичного» knows the bank's rate even while the person's wins.
    expect(own.auto).toEqual(AUTO[0])

    const half = resolveRates(
      ctx({ settings: { rates: [{ currency: 'USD', sell: 41, buy: null }] }, autoRates: AUTO }),
      ['USD'],
      buying
    )[0]
    expect(half).toMatchObject({ sell: 41, sellFrom: 'set', buy: 45.5, buyFrom: 'auto' })

    const bank = resolveRates(ctx({ autoRates: AUTO, lastRates: LAST }), ['USD'], buying)[0]
    expect(bank).toMatchObject({ sell: 45, buy: 45.5, sellFrom: 'auto', buyFrom: 'auto' })
    expect(rateMissing(bank)).toBe(false)

    const withdrawal = resolveRates(ctx({ lastRates: LAST }), ['USD'], buying)[0]
    expect(withdrawal).toMatchObject({ sell: 44, buy: null, sellFrom: 'withdrawal', auto: null })
    expect(rateMissing(withdrawal)).toBe(true)
  })

  it('a plan in dollars waits for a rate without the bank’s and is counted with it', () => {
    const base = {
      settings: { incomeMode: 'own' as const, incomeOwn: 50000 },
      plans: [
        {
          id: 'p',
          title: 'План',
          kind: 'save' as const,
          amount: 1000,
          currency: 'USD' as const,
          deadline: '2027-08',
          startMonth: '2027-01',
          saved: 0,
          savedCurrency: null,
          savedAt: null,
          cushionMonths: null,
          debtIds: null,
          debtOrder: 'deadline' as const,
          note: '',
          position: 1,
          createdAt: T,
          updatedAt: T
        }
      ]
    }
    expect(forecastPlans(ctx(base)).plans[0].status).toBe('needs-rate')
    const f = forecastPlans(ctx({ ...base, autoRates: AUTO }))
    expect(f.missingRates).toEqual([])
    expect(f.plans[0].status).not.toBe('needs-rate')
  })
})

/* ───────── the schedule ───────── */

type StoreLike = Pick<ExchangeRateStore, 'all' | 'newest' | 'put'>

function memoryStore(): StoreLike & { rows: ExchangeRate[] } {
  const rows: ExchangeRate[] = []
  return {
    rows,
    all: () => [...rows],
    newest: () => (rows.length ? Math.max(...rows.map((r) => r.fetchedAt)) : null),
    put: (rates, source, at) => {
      for (const r of rates) {
        const i = rows.findIndex((x) => x.currency === r.currency)
        const row = { ...r, source, fetchedAt: at }
        if (i >= 0) rows[i] = row
        else rows.push(row)
      }
    }
  }
}

describe('RatesService', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(T)
  })
  afterEach(() => vi.useRealTimers())

  const make = (
    transport: Transport,
    opts: { mode?: Mode; enabled?: () => boolean } = {}
  ): {
    service: RatesService
    store: ReturnType<typeof memoryStore>
    changed: ReturnType<typeof vi.fn>
  } => {
    const store = memoryStore()
    const changed = vi.fn()
    const service = new RatesService({
      store,
      transport,
      mode: opts.mode ?? 'live',
      enabled: opts.enabled ?? ((): boolean => true),
      changed
    })
    return { service, store, changed }
  }
  const ok = (body: unknown = MONOBANK): Transport => vi.fn(async () => ({ status: 200, body }))

  it('asks at the start, then only when the rates are older than 6 hours', async () => {
    const transport = ok()
    const { service, store, changed } = make(transport)
    service.start()
    await vi.advanceTimersByTimeAsync(FIRST_TICK_MS)
    expect(transport).toHaveBeenCalledTimes(1)
    expect(transport).toHaveBeenCalledWith('monobank', expect.any(AbortSignal))
    expect(store.rows.map((r) => r.currency)).toEqual(['USD', 'EUR', 'PLN', 'GBP'])
    expect(changed).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(STALE_MS - TICK_MS)
    expect(transport).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(TICK_MS * 2)
    expect(transport).toHaveBeenCalledTimes(2)
    service.stop()
  })

  it('«Оновити зараз» never asks the bank more often than it renews its list', async () => {
    const transport = ok()
    const { service } = make(transport)
    expect((await service.refresh()).ok).toBe(true)
    expect((await service.refresh()).ok).toBe(true)
    expect(transport).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(MIN_GAP_MS)
    await service.refresh()
    expect(transport).toHaveBeenCalledTimes(2)
  })

  it('a bank that refused counts against the limit; no answer does not', async () => {
    const transport: Transport = vi.fn(async () => ({ status: 429, body: null }))
    const { service } = make(transport)
    const first = await service.refresh()
    expect(first).toMatchObject({ ok: false })
    expect(transport).toHaveBeenCalledTimes(2) // monobank, then the NBU
    const again = await service.refresh()
    expect(again).toMatchObject({ ok: false, message: expect.stringContaining('5 хвилин') })
    expect(transport).toHaveBeenCalledTimes(2)
  })

  it('offline: skipped quietly with a reason for the person, asked again at the next check', async () => {
    let online = false
    const transport: Transport = vi.fn(async (source) => {
      if (!online) throw new Error('net::ERR_INTERNET_DISCONNECTED')
      return { status: 200, body: source === 'monobank' ? MONOBANK : NBU }
    })
    const { service, store } = make(transport)
    service.start()
    await vi.advanceTimersByTimeAsync(FIRST_TICK_MS)
    expect(store.rows).toEqual([])
    expect(service.state().error).toContain('немає зв’язку')
    online = true
    await vi.advanceTimersByTimeAsync(TICK_MS)
    expect(store.rows).toHaveLength(4)
    expect(service.state().error).toBeNull()
    service.stop()
  })

  it('monobank down: the NBU’s official rate', async () => {
    const transport: Transport = vi.fn(async (source) =>
      source === 'monobank' ? { status: 503, body: null } : { status: 200, body: NBU }
    )
    const { service, store } = make(transport)
    expect((await service.refresh()).ok).toBe(true)
    expect(store.rows.every((r) => r.source === 'nbu' && r.sell === r.buy)).toBe(true)
  })

  it('«Тестовий режим» and a switched-off setting never ask; automated runs only on «Оновити зараз»', async () => {
    const off = ok()
    const sandbox = make(off, { mode: 'off' })
    sandbox.service.start()
    await vi.advanceTimersByTimeAsync(STALE_MS)
    expect(await sandbox.service.refresh()).toMatchObject({ ok: false })
    expect(sandbox.service.state()).toMatchObject({ available: false, rates: [] })
    expect(off).not.toHaveBeenCalled()

    const disabled = ok()
    const switched = make(disabled, { enabled: () => false })
    switched.service.start()
    await vi.advanceTimersByTimeAsync(STALE_MS)
    expect(await switched.service.refresh()).toMatchObject({ ok: false })
    expect(disabled).not.toHaveBeenCalled()
    switched.service.stop()

    const fake = ok()
    const quiet = make(fake, { mode: 'quiet' })
    quiet.service.start()
    await vi.advanceTimersByTimeAsync(STALE_MS)
    expect(fake).not.toHaveBeenCalled()
    expect((await quiet.service.refresh()).ok).toBe(true)
    expect(fake).toHaveBeenCalledTimes(1)
  })

  it('switched on again: asks at once; off: the plans stop using the bank’s rates', async () => {
    let on = false
    const transport = ok()
    const { service, changed } = make(transport, { enabled: () => on })
    on = true
    service.settingsChanged()
    await vi.advanceTimersByTimeAsync(0)
    expect(transport).toHaveBeenCalledTimes(1)
    on = false
    service.settingsChanged()
    expect(service.state().rates).toEqual([])
    expect(changed).toHaveBeenCalledTimes(3)
  })
})
