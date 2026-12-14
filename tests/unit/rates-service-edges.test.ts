/**
 * «Курси валют» at their edges: bank answers that are partly or wholly nonsense, the limits of a sane rate, one
 * request at a time, the schedule with fresh rates, the records' day rates run along, and the plans' order of rates
 * for a base other than the hryvnia. Every transport is a fake; time is a fake clock.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { pairRate, ratesIn, type ExchangeRate } from '@shared/domain/exchange-rates'
import { rateMissing, resolveRates } from '@shared/domain/plan-engine/rates'
import { DEFAULT_PLAN_SETTINGS, type PlanContext, type PlanSettings } from '@shared/domain/plans'
import { parseMonobank, parseNbu } from '@main/services/rates/sources'
import { FIRST_TICK_MS, MIN_GAP_MS, RatesService, STALE_MS, TICK_MS } from '@main/services/rates'
import type { DayRatesService } from '@main/services/rates/days'
import type { ExchangeRateStore } from '@main/services/rates/store'
import type { RatesTransport } from '@main/services/rates/transport'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const T = new Date(2026, 11, 14, 12).getTime()
const USD_ROW = { currencyCodeA: 840, currencyCodeB: 980, rateBuy: 41.2, rateSell: 41.6 }

describe('reading the banks: the edges', () => {
  it('monobank: a pair against another currency (EUR→USD) is never taken for EUR→UAH', () => {
    expect(
      parseMonobank([{ currencyCodeA: 978, currencyCodeB: 840, rateBuy: 1.07, rateSell: 1.09 }])
    ).toEqual([])
  })

  it('monobank: one price missing — the cross rate if there is one, else nothing', () => {
    expect(
      parseMonobank([
        { currencyCodeA: 840, currencyCodeB: 980, rateBuy: 41.2, rateCross: 41.4 },
        { currencyCodeA: 978, currencyCodeB: 980, rateSell: 45.1 }
      ])
    ).toEqual([{ currency: 'USD', sell: 41.4, buy: 41.4 }])
  })

  it('a sane rate is above 0 and at most 1 000 per unit', () => {
    expect(parseNbu([{ cc: 'USD', rate: 1000 }])).toEqual([
      { currency: 'USD', sell: 1000, buy: 1000 }
    ])
    expect(parseNbu([{ cc: 'USD', rate: 1000.01 }])).toEqual([])
    expect(parseNbu([{ cc: 'USD', rate: 0 }])).toEqual([])
    expect(parseNbu([{ cc: 'USD', rate: 0.0001 }])).toHaveLength(1)
  })

  it('an answer that is no list, or a list of the wrong shape, gives no rate', () => {
    for (const body of [undefined, 42, {}, { rates: [] }, [{ cc: 'USD' }], [{ rate: 41 }]])
      expect(parseNbu(body)).toEqual([])
    expect(parseMonobank([{ currencyCodeA: '840', currencyCodeB: 980, rateCross: 41 }])).toEqual([])
  })

  it('the first row of a currency counts when the answer repeats it', () => {
    expect(
      parseNbu([
        { cc: 'USD', rate: 41.5 },
        { cc: 'USD', rate: 99 }
      ])
    ).toEqual([{ currency: 'USD', sell: 41.5, buy: 41.5 }])
  })

  it('one broken row of a currency Vault does not use never throws away the rates it does use', () => {
    // A past day of the NBU with nothing for one exotic currency: before, the whole day was «no rates» for good.
    expect(
      parseNbu([
        { cc: 'XDR', rate: null },
        { cc: 'USD', rate: 41.5 }
      ])
    ).toEqual([{ currency: 'USD', sell: 41.5, buy: 41.5 }])
    expect(
      parseMonobank([{ currencyCodeA: 36, currencyCodeB: 980, rateCross: null }, USD_ROW])
    ).toEqual([{ currency: 'USD', sell: 41.2, buy: 41.6 }])
  })
})

describe('crossing: the edges', () => {
  const r = (
    currency: ExchangeRate['currency'],
    sell: number,
    buy: number,
    fetchedAt = T
  ): ExchangeRate => ({
    currency,
    sell,
    buy,
    source: 'monobank',
    fetchedAt
  })

  it('a price of 0 is no rate: the pair is unknown, never 0 or Infinity', () => {
    expect(pairRate([r('USD', 0, 0)], 'USD', 'UAH')).toBeNull()
    expect(pairRate([r('USD', 41, 0)], 'UAH', 'USD')).toBeNull()
  })

  it('base PLN without a PLN rate: no currency can be crossed into it', () => {
    expect(ratesIn('PLN', [r('USD', 41, 42), r('EUR', 44, 46)])).toEqual([])
  })

  it('base PLN: the hryvnia is offered too, dated by the PLN rate', () => {
    const list = ratesIn('PLN', [r('PLN', 10, 10.5, T - 5)])
    expect(list).toEqual([
      { currency: 'UAH', sell: 0.095238, buy: 0.1, source: 'monobank', at: T - 5 }
    ])
  })
})

/* ───────── the service ───────── */

type StoreLike = Pick<ExchangeRateStore, 'all' | 'newest' | 'put'>

function memoryStore(): StoreLike & { rows: ExchangeRate[] } {
  const rows: ExchangeRate[] = []
  return {
    rows,
    all: () => [...rows],
    newest: () => (rows.length ? Math.max(...rows.map((x) => x.fetchedAt)) : null),
    put: (rates, source, at) => {
      for (const x of rates) {
        const i = rows.findIndex((y) => y.currency === x.currency)
        const row = { ...x, source, fetchedAt: at }
        if (i >= 0) rows[i] = row
        else rows.push(row)
      }
    }
  }
}

describe('RatesService: the edges', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(T)
  })
  afterEach(() => vi.useRealTimers())

  type Days = Pick<DayRatesService, 'start' | 'stop' | 'fill' | 'afterChange'>
  const days = (): { [K in keyof Days]: Mock<Days[K]> } => ({
    start: vi.fn<Days['start']>(),
    stop: vi.fn<Days['stop']>(),
    fill: vi.fn<Days['fill']>(async () => 0),
    afterChange: vi.fn<Days['afterChange']>()
  })

  const make = (
    transport: RatesTransport,
    opts: { enabled?: () => boolean; store?: ReturnType<typeof memoryStore> } = {}
  ): {
    service: RatesService
    store: ReturnType<typeof memoryStore>
    changed: ReturnType<typeof vi.fn>
    d: ReturnType<typeof days>
  } => {
    const store = opts.store ?? memoryStore()
    const changed = vi.fn()
    const d = days()
    const service = new RatesService({
      store,
      transport,
      days: d,
      mode: 'live',
      enabled: opts.enabled ?? ((): boolean => true),
      changed
    })
    return { service, store, changed, d }
  }

  it('monobank answers 200 with nonsense: the NBU is asked in the same refresh', async () => {
    const transport = vi.fn<RatesTransport>(async (source) =>
      source === 'monobank'
        ? { status: 200, body: { errorDescription: 'Unknown' } }
        : { status: 200, body: [{ cc: 'USD', rate: 41.5 }] }
    )
    const { service, store } = make(transport)
    expect((await service.refresh()).ok).toBe(true)
    expect(transport.mock.calls.map((c) => c[0])).toEqual(['monobank', 'nbu'])
    expect(store.rows).toMatchObject([{ currency: 'USD', source: 'nbu' }])
  })

  it('a refresh that is running is shared: one request for two clicks', async () => {
    let release = (): void => {}
    const gate = new Promise<void>((r) => (release = r))
    const transport = vi.fn<RatesTransport>(async () => {
      await gate
      return { status: 200, body: [USD_ROW] }
    })
    const { service } = make(transport)
    const a = service.refresh()
    const b = service.refresh()
    expect(b).toBe(a)
    release()
    await a
    expect(transport).toHaveBeenCalledTimes(1)
  })

  it('every refresh, even a failed one, also fills in the records still without a rate', async () => {
    const { service, d } = make(vi.fn<RatesTransport>(async () => ({ status: 503, body: null })))
    await service.refresh()
    await vi.advanceTimersByTimeAsync(0)
    expect(d.fill).toHaveBeenCalledTimes(1)
  })

  it('fresh rates at the start: the first check asks nothing', async () => {
    const store = memoryStore()
    store.put([{ currency: 'USD', sell: 41, buy: 42 }], 'monobank', T - STALE_MS + TICK_MS * 2)
    const transport = vi.fn<RatesTransport>(async () => ({ status: 200, body: [USD_ROW] }))
    const { service } = make(transport, { store })
    service.start()
    await vi.advanceTimersByTimeAsync(FIRST_TICK_MS + TICK_MS)
    expect(transport).not.toHaveBeenCalled()
    // Once they are older than 6 hours, the next check asks.
    await vi.advanceTimersByTimeAsync(TICK_MS)
    expect(transport).toHaveBeenCalledTimes(1)
    service.stop()
  })

  it('start twice: still one schedule; the day rates start with it and stop with it', async () => {
    const transport = vi.fn<RatesTransport>(async () => ({ status: 200, body: [USD_ROW] }))
    const { service, d } = make(transport)
    service.start()
    service.start()
    await vi.advanceTimersByTimeAsync(FIRST_TICK_MS)
    expect(transport).toHaveBeenCalledTimes(1)
    expect(d.start).toHaveBeenCalledWith(FIRST_TICK_MS, TICK_MS)
    service.stop()
    expect(d.stop).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(STALE_MS * 2)
    expect(transport).toHaveBeenCalledTimes(1)
  })

  it('stop aborts a request on the way', async () => {
    let signal: AbortSignal | undefined
    const { service } = make(
      vi.fn<RatesTransport>(async (_s, sig) => {
        signal = sig
        return { status: 200, body: [USD_ROW] }
      })
    )
    await service.refresh()
    expect(signal?.aborted).toBe(false)
    service.stop()
    expect(signal?.aborted).toBe(true)
  })

  it('rates renewed under 5 minutes ago: «Оновити зараз» is ok without a request', async () => {
    const store = memoryStore()
    store.put([{ currency: 'USD', sell: 41, buy: 42 }], 'monobank', T - MIN_GAP_MS + 1)
    const transport = vi.fn<RatesTransport>()
    const { service } = make(transport, { store })
    expect(await service.refresh()).toMatchObject({ ok: true })
    expect(transport).not.toHaveBeenCalled()
  })

  it('a refresh that went through clears the error of the one before', async () => {
    let online = false
    const { service } = make(
      vi.fn<RatesTransport>(async () => {
        if (!online) throw new Error('net::ERR_NAME_NOT_RESOLVED')
        return { status: 200, body: [USD_ROW] }
      })
    )
    expect(await service.refresh()).toMatchObject({ ok: false })
    expect(service.state().error).toMatch(/немає зв’язку/)
    online = true
    // No answer is no answer: the 5-minute limit does not hold the next try back.
    expect(await service.refresh()).toMatchObject({ ok: true })
    expect(service.state().error).toBeNull()
  })

  it('switched off: the state shows no rates and no error, even when they are stored', async () => {
    let on = true
    const { service, store } = make(
      vi.fn<RatesTransport>(async () => ({ status: 200, body: [USD_ROW] })),
      { enabled: () => on }
    )
    await service.refresh()
    expect(store.rows).toHaveLength(1)
    on = false
    expect(service.state()).toEqual({ enabled: false, available: true, rates: [], error: null })
  })

  it('a setting changed that is not this one: nothing counts again', () => {
    const { service, changed, d } = make(vi.fn<RatesTransport>())
    service.settingsChanged()
    expect(changed).not.toHaveBeenCalled()
    expect(d.afterChange).not.toHaveBeenCalled()
  })

  it('switched on: the records’ day rates run too', () => {
    let on = false
    const { service, d } = make(
      vi.fn<RatesTransport>(async () => ({ status: 200, body: [USD_ROW] })),
      { enabled: () => on }
    )
    on = true
    service.settingsChanged()
    expect(d.afterChange).toHaveBeenCalledTimes(1)
  })
})

/* ───────── the plans ───────── */

function ctx(settings: Partial<PlanSettings>, autoRates?: PlanContext['autoRates']): PlanContext {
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
    autoRates
  }
}

describe('resolveRates: the edges', () => {
  it('the base currency is never in the list; a currency nobody gave a rate is missing, not 1', () => {
    const r = resolveRates(ctx({ baseCurrency: 'USD' }), ['USD', 'EUR'], new Set())
    expect(r.map((x) => x.currency)).toEqual(['EUR'])
    expect(r[0]).toMatchObject({ sell: null, buy: null, sellFrom: null, buyFrom: null })
    expect(rateMissing(r[0])).toBe(true)
  })

  it('only the person’s buying rate: selling comes from the bank, each says where from', () => {
    const auto = [
      { currency: 'EUR' as const, sell: 1.07, buy: 1.09, source: 'monobank' as const, at: T }
    ]
    const [eur] = resolveRates(
      ctx({ baseCurrency: 'USD', rates: [{ currency: 'EUR', sell: null, buy: 1.2 }] }, auto),
      ['EUR'],
      new Set(['EUR' as const])
    )
    expect(eur).toMatchObject({ sell: 1.07, sellFrom: 'auto', buy: 1.2, buyFrom: 'set' })
    expect(rateMissing(eur)).toBe(false)
  })

  it('selling known and nothing to buy: not missing; something to buy without a buying rate: missing', () => {
    const lastRates = [{ currency: 'USD' as const, rate: 41, at: T - 1 }]
    const c = { ...ctx({}), lastRates }
    const [sellOnly] = resolveRates(c, ['USD'], new Set())
    expect(sellOnly).toMatchObject({ sell: 41, buy: null, needsBuy: false, withdrawalAt: T - 1 })
    expect(rateMissing(sellOnly)).toBe(false)
    const [mustBuy] = resolveRates(c, ['USD'], new Set(['USD' as const]))
    expect(rateMissing(mustBuy)).toBe(true)
  })
})
