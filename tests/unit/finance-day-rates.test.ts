/**
 * DayRatesService — the rate of each record's day: the bank's latest for today and yesterday, the NBU of a past date
 * asked once, at most 60 days a run, a day the NBU had nothing for not asked again for an hour, offline — the run
 * stops and the next one asks again, one run at a time, the schedule, «Тестовий режим» and switched off. Every
 * transport here is a fake; time is a fake clock.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AFTER_CHANGE_MS,
  DAY_RETRY_MS,
  DAYS_PER_RUN,
  DayRatesService,
  type DayRatesDeps
} from '@main/services/rates/days'
import { RatesNetworkError, type RatesTransport } from '@main/services/rates/transport'
import type { SourceRate } from '@main/services/rates/sources'
import type { ExchangeRate, RateSource } from '@shared/domain/exchange-rates'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()
const NOW = at(2026, 12, 14)
const NBU = [
  { cc: 'USD', rate: 41.5 },
  { cc: 'EUR', rate: 44.8 }
]

/** `n` days back from 13 December 2026, yyyy-mm-dd, newest first. */
const pastDays = (n: number): string[] =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(2026, 11, 13 - i, 12)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

interface Put {
  day: string
  rates: SourceRate[]
  source: RateSource
}

function make(over: Partial<DayRatesDeps> & { need?: string[] } = {}): {
  svc: DayRatesService
  puts: Put[]
  asked: string[]
  need: string[]
  changed: ReturnType<typeof vi.fn>
  clock: { now: number }
} {
  const puts: Put[] = []
  const asked: string[] = []
  const kept = new Set<string>()
  const need = over.need ?? []
  const clock = { now: NOW }
  const changed = vi.fn()
  const transport: RatesTransport =
    over.transport ??
    (async (source, _signal, day) => {
      asked.push(`${source}:${day}`)
      return { status: 200, body: NBU }
    })
  const svc = new DayRatesService({
    latest: () => [],
    days: {
      put: (day, rates, source) => {
        if (kept.has(day)) return
        kept.add(day)
        puts.push({ day, rates, source })
      }
    },
    mode: 'live',
    gapMs: 0,
    enabled: () => true,
    // A day is needed until it is kept.
    needed: () => need.filter((d) => !kept.has(d)),
    stamp: () => 0,
    changed,
    now: () => clock.now,
    ...over,
    transport
  })
  return { svc, puts, asked, need, changed, clock }
}

describe('today and yesterday — the bank’s latest rates', () => {
  const latest = (fetchedAt: number): ExchangeRate[] => [
    { currency: 'USD', sell: 41.2, buy: 41.6, source: 'monobank', fetchedAt }
  ]

  it('taken today: kept for today and for yesterday, without a request', () => {
    const { svc, puts, asked } = make({ latest: () => latest(NOW - 3600_000) })
    svc.afterChange()
    expect(puts.map((p) => `${p.source}:${p.day}`)).toEqual([
      'monobank:2026-12-14',
      'monobank:2026-12-13'
    ])
    expect(puts[0].rates).toEqual([{ currency: 'USD', sell: 41.2, buy: 41.6 }])
    expect(asked).toEqual([])
  })

  it('taken yesterday: kept for yesterday only — not passed off as today’s', () => {
    const { svc, puts } = make({ latest: () => latest(at(2026, 12, 13, 20)) })
    svc.afterChange()
    expect(puts.map((p) => p.day)).toEqual(['2026-12-13'])
  })

  it('taken earlier than yesterday: kept for no day', () => {
    const { svc, puts } = make({ latest: () => latest(at(2026, 12, 10)) })
    svc.afterChange()
    expect(puts).toEqual([])
  })

  it('the same latest rates on every change are written once', () => {
    const put = vi.fn()
    const rates = latest(NOW - 1000)
    const { svc } = make({ latest: () => rates, days: { put } })
    svc.afterChange()
    svc.afterChange()
    svc.afterChange()
    expect(put).toHaveBeenCalledTimes(2)
  })
})

describe('a past day — the NBU of that date', () => {
  it('at most 60 days a run in the app; the next run goes on with the rest', async () => {
    const { svc, puts, asked } = make({ need: pastDays(75) })
    expect(await svc.fill()).toBe(DAYS_PER_RUN)
    expect(asked).toHaveLength(DAYS_PER_RUN)
    // Newest first: the days a person looks at fill in first.
    expect(asked[0]).toBe('nbu:2026-12-13')
    expect(await svc.fill()).toBe(15)
    expect(puts).toHaveLength(75)
    expect(await svc.fill()).toBe(0)
  })

  it('automated runs ask every day at once', async () => {
    const { svc } = make({ need: pastDays(75), mode: 'quiet' })
    expect(await svc.fill()).toBe(75)
  })

  it('a day ahead of today is never asked', async () => {
    const { svc, asked } = make({ need: ['2026-12-20', '2026-12-01'] })
    expect(await svc.fill()).toBe(1)
    expect(asked).toEqual(['nbu:2026-12-01'])
  })

  it.each([
    ['HTTP 429', { status: 429, body: { message: 'Too many requests' } }],
    ['an empty list', { status: 200, body: [] }],
    ['an HTML page', { status: 200, body: '<html>' }],
    ['a currency it does not know', { status: 200, body: [{ cc: 'XAU', rate: 1e5 }] }],
    ['a rate that is no rate', { status: 200, body: [{ cc: 'USD', rate: -1 }] }]
  ])('%s: the day is not kept, not asked again for an hour, then asked', async (_, reply) => {
    let answer: { status: number; body: unknown } = reply
    const asked: string[] = []
    const { svc, puts, clock, changed } = make({
      need: ['2026-12-01'],
      transport: async (_s, _sig, day) => {
        asked.push(day!)
        return answer
      }
    })
    expect(await svc.fill()).toBe(0)
    expect(puts).toEqual([])
    expect(changed).not.toHaveBeenCalled()
    clock.now += DAY_RETRY_MS - 1
    await svc.fill()
    expect(asked).toHaveLength(1)
    clock.now += 1
    answer = { status: 200, body: NBU }
    expect(await svc.fill()).toBe(1)
    expect(asked).toHaveLength(2)
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('a day the NBU answered without a currency a record needs is not asked again for an hour', async () => {
    // A PLN expense of 1 December; the NBU's answer for that date has dollars and euros only. Before, the same day was
    // asked on every run (every 15 minutes, every change) and every sum was counted again each time.
    const asked: string[] = []
    const { svc, clock, changed } = make({
      needed: () => ['2026-12-01'],
      transport: async (_s, _sig, day) => {
        asked.push(day!)
        return { status: 200, body: NBU }
      }
    })
    await svc.fill()
    expect(asked).toHaveLength(1)
    await svc.fill()
    svc.afterChange()
    expect(asked).toHaveLength(1)
    expect(changed).toHaveBeenCalledTimes(1)
    clock.now += DAY_RETRY_MS
    await svc.fill()
    expect(asked).toHaveLength(2)
  })

  it('an empty day does not hold up the others of the run', async () => {
    const { svc, puts } = make({
      need: ['2026-12-03', '2026-12-02', '2026-12-01'],
      transport: async (_s, _sig, day) =>
        day === '2026-12-02' ? { status: 200, body: [] } : { status: 200, body: NBU }
    })
    expect(await svc.fill()).toBe(2)
    expect(puts.map((p) => p.day)).toEqual(['2026-12-03', '2026-12-01'])
  })

  it('no answer (offline, a timeout): the run stops at once and nothing counts as kept', async () => {
    const asked: string[] = []
    const { svc, changed } = make({
      need: ['2026-12-03', '2026-12-02', '2026-12-01'],
      transport: async (_s, _sig, day) => {
        asked.push(day!)
        throw new RatesNetworkError('timeout')
      }
    })
    expect(await svc.fill()).toBe(0)
    expect(asked).toEqual(['2026-12-03'])
    expect(changed).not.toHaveBeenCalled()
    // Offline is no «empty day»: the next run asks the same day right away.
    await svc.fill()
    expect(asked).toEqual(['2026-12-03', '2026-12-03'])
  })

  it('the NBU’s rates are kept as one price for selling and buying', async () => {
    const { svc, puts } = make({ need: ['2026-12-01'] })
    await svc.fill()
    expect(puts[0]).toEqual({
      day: '2026-12-01',
      source: 'nbu',
      rates: [
        { currency: 'USD', sell: 41.5, buy: 41.5 },
        { currency: 'EUR', sell: 44.8, buy: 44.8 }
      ]
    })
  })

  it('one run at a time: a second call while it runs gets the same run', async () => {
    let release = (): void => {}
    const gate = new Promise<void>((r) => (release = r))
    const asked: string[] = []
    const { svc } = make({
      need: ['2026-12-01'],
      transport: async (_s, _sig, day) => {
        asked.push(day!)
        await gate
        return { status: 200, body: NBU }
      }
    })
    const a = svc.fill()
    const b = svc.fill()
    expect(b).toBe(a)
    release()
    expect(await a).toBe(1)
    expect(asked).toEqual(['2026-12-01'])
  })

  it('records got their rate without a request: the sums count again all the same', async () => {
    const { svc, changed } = make({ stamp: () => 3 })
    expect(await svc.fill()).toBe(0)
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('a failing stamp in afterChange is logged, never thrown at the write that caused it', () => {
    const { svc } = make({
      stamp: () => {
        throw new Error('SQLITE_BUSY')
      }
    })
    expect(() => svc.afterChange()).not.toThrow()
  })
})

describe('«Тестовий режим» and switched off', () => {
  it('off: no request, no day kept, nothing stamped', async () => {
    const stamp = vi.fn(() => 0)
    const { svc, asked, puts } = make({
      mode: 'off',
      need: ['2026-12-01'],
      stamp,
      latest: () => [{ currency: 'USD', sell: 41, buy: 41, source: 'monobank', fetchedAt: NOW }]
    })
    svc.start(10, 100)
    svc.afterChange()
    expect(await svc.fill()).toBe(0)
    expect(asked).toEqual([])
    expect(puts).toEqual([])
    expect(stamp).not.toHaveBeenCalled()
  })

  it('switched off: the same; switched on again — the next run asks', async () => {
    let on = false
    const { svc, asked } = make({ enabled: () => on, need: ['2026-12-01'] })
    svc.afterChange()
    expect(await svc.fill()).toBe(0)
    expect(asked).toEqual([])
    on = true
    expect(await svc.fill()).toBe(1)
  })
})

describe('the schedule', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('the app: a run after the first wait, then every tick; stop ends it', async () => {
    const { svc, asked, need } = make({ need: ['2026-12-01'] })
    svc.start(10_000, 60_000)
    await vi.advanceTimersByTimeAsync(9_999)
    expect(asked).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(asked).toEqual(['nbu:2026-12-01'])
    need.push('2026-11-30')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(asked).toHaveLength(2)
    svc.stop()
    need.push('2026-11-29')
    await vi.advanceTimersByTimeAsync(600_000)
    expect(asked).toHaveLength(2)
  })

  it('automated runs: one run right at the start, no timer', async () => {
    const { svc, asked, need } = make({ mode: 'quiet', need: ['2026-12-01'] })
    svc.start(10_000, 60_000)
    await vi.advanceTimersByTimeAsync(0)
    expect(asked).toHaveLength(1)
    need.push('2026-11-30')
    await vi.advanceTimersByTimeAsync(600_000)
    expect(asked).toHaveLength(1)
  })

  it('several changes in a row make one run, 2 s after the last', async () => {
    const { svc, asked, need } = make({ need: ['2026-12-01'] })
    svc.afterChange()
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS - 500)
    need.push('2026-11-30')
    svc.afterChange()
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS - 1)
    expect(asked).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(asked).toEqual(['nbu:2026-12-01', 'nbu:2026-11-30'])
  })

  it('a change with nothing to ask (all days kept or ahead) starts no run', async () => {
    const transport = vi.fn<RatesTransport>()
    const { svc } = make({ need: ['2026-12-31'], transport })
    svc.afterChange()
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS * 10)
    expect(transport).not.toHaveBeenCalled()
  })
})
