/**
 * The rate of each record's day (convert.ts): Vault keeps the rates of the days its records need (`exchange_rate_days`)
 * and fixes them on the records. Today and yesterday — the bank's latest rates when they are of that day; an older day
 * — the NBU's official rate of that date, asked once and kept for good. Never blocks a write: after any change the
 * records get what is already kept (at once), the rest is asked in the background — at the start, after a change, by
 * the schedule and «Оновити зараз». Offline — the records wait («курс уточнюється») and the next check asks again.
 * Modes as the latest rates: «Тестовий режим» — nothing; automated runs — a pretend bank; switched off — nothing new.
 */
import { localDay } from '@shared/domain/finance'
import type { ExchangeRate } from '@shared/domain/exchange-rates'
import { log } from '../../core/logger'
import type { DayRateStore } from './day-store'
import type { RatesMode } from './index'
import { parseNbu, type SourceRate } from './sources'
import type { RatesTransport } from './transport'

/** How many days one background run asks at most (the next check goes on): a long history fills in over a few runs. */
export const DAYS_PER_RUN = 60
/** Between two requests to the NBU: a public service, asked one day at a time. */
export const DAY_GAP_MS = 250
/** A day the NBU had nothing for is not asked again sooner. */
export const DAY_RETRY_MS = 3600_000
/** A change waits this long before the background run: several writes in a row make one. */
export const AFTER_CHANGE_MS = 2000

export interface DayRatesDeps {
  /** The bank's latest rates (today and yesterday). */
  latest: () => ExchangeRate[]
  days: Pick<DayRateStore, 'put'>
  transport: RatesTransport
  mode: RatesMode
  /** «Підтягувати курси автоматично». */
  enabled: () => boolean
  /** The days whose rates the records still need, newest first. */
  needed: () => string[]
  /** Fixes the kept rates on the records; how many got one. */
  stamp: () => number
  /** New rates on the records: every sum counts again. */
  changed: () => void
  now?: () => number
  /** Waits between requests (tests and automated runs: none). */
  gapMs?: number
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export class DayRatesService {
  private readonly now: () => number
  private readonly gap: number
  private running: Promise<number> | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private interval: ReturnType<typeof setInterval> | null = null
  private readonly emptyUntil = new Map<string, number>()
  /** What keepRecent already wrote (day and the rates' time): a write on every change would be for nothing. */
  private keptRecent = ''
  private readonly abort = new AbortController()

  constructor(private readonly deps: DayRatesDeps) {
    this.now = deps.now ?? Date.now
    this.gap = deps.gapMs ?? (deps.mode === 'live' ? DAY_GAP_MS : 0)
  }

  private get on(): boolean {
    return this.deps.mode !== 'off' && this.deps.enabled()
  }

  /** Live — a run soon after the start and then with the latest rates' checks; automated runs — one run now. */
  start(firstMs: number, everyMs: number): void {
    if (this.deps.mode === 'off' || this.interval) return
    if (this.deps.mode === 'quiet') {
      void this.fill()
      return
    }
    this.later(firstMs)
    this.interval = setInterval(() => void this.fill(), everyMs)
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer)
    if (this.interval) clearInterval(this.interval)
    this.timer = null
    this.interval = null
    this.abort.abort()
  }

  /**
   * Something changed (a record, the base currency, the latest rates): the records get the kept rates right away —
   * before any page asks for its sums again; the days still missing are asked a little later, in the background.
   */
  afterChange(): void {
    if (!this.on) return
    try {
      this.keepRecent()
      this.deps.stamp()
      if (this.deps.needed().some((d) => this.askable(d)))
        this.later(this.deps.mode === 'live' ? AFTER_CHANGE_MS : 0)
    } catch (e) {
      log.error('[rates] record rates failed', e)
    }
  }

  /** One background run at a time; the number of days kept. */
  fill(): Promise<number> {
    this.running ??= this.run()
      .catch((e: unknown) => {
        log.error('[rates] day rates failed', e)
        return 0
      })
      .finally(() => (this.running = null))
    return this.running
  }

  private later(ms: number): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      void this.fill()
    }, ms)
  }

  private today(): string {
    return localDay(this.now())
  }

  private yesterday(): string {
    const d = new Date(this.now())
    return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12).getTime())
  }

  /** A day that can be asked now: not ahead of today, not one the NBU just had nothing for. */
  private askable(day: string): boolean {
    return day <= this.today() && (this.emptyUntil.get(day) ?? 0) <= this.now()
  }

  /**
   * The bank's latest rates stand for today (when taken today) and for yesterday (when taken yesterday or today), as
   * the rates of those days: kept once, so a record of today is counted the same tomorrow.
   */
  private keepRecent(): number {
    const latest = this.deps.latest()
    const mark = `${this.today()}:${latest.map((r) => r.fetchedAt).join(',')}`
    if (mark === this.keptRecent) return 0
    this.keptRecent = mark
    let kept = 0
    for (const day of [this.today(), this.yesterday()]) {
      const of = latest.filter((r) => {
        const taken = localDay(r.fetchedAt)
        return taken === day || (day === this.yesterday() && taken === this.today())
      })
      if (!of.length) continue
      for (const source of new Set(of.map((r) => r.source))) {
        const rates: SourceRate[] = of
          .filter((r) => r.source === source)
          .map((r) => ({ currency: r.currency, sell: r.sell, buy: r.buy }))
        this.deps.days.put(day, rates, source, this.now())
        kept++
      }
    }
    return kept
  }

  private async run(): Promise<number> {
    if (!this.on) return 0
    this.keepRecent()
    let written = this.deps.stamp()
    const days = this.deps.needed().filter((d) => this.askable(d))
    let kept = 0
    const answered: string[] = []
    for (const day of days.slice(0, this.deps.mode === 'live' ? DAYS_PER_RUN : days.length)) {
      if (!this.on || this.abort.signal.aborted) break
      if (kept > 0 && this.gap) await sleep(this.gap)
      let reply
      try {
        reply = await this.deps.transport('nbu', this.abort.signal, day)
      } catch (e) {
        // No answer: offline — the records wait, the next check asks again.
        log.warn(`[rates] NBU of a past day: ${e instanceof Error ? e.message : String(e)}`)
        break
      }
      const rates = reply.status === 200 ? parseNbu(reply.body) : []
      if (!rates.length) {
        this.emptyUntil.set(day, this.now() + DAY_RETRY_MS)
        log.warn(
          `[rates] NBU of a past day: ${reply.status === 200 ? 'no rates' : `HTTP ${reply.status}`}`
        )
        continue
      }
      this.deps.days.put(day, rates, 'nbu', this.now())
      answered.push(day)
      kept++
    }
    if (kept) {
      written += this.deps.stamp()
      // The NBU answered, but not for every currency a record of that day needs: as a day it had nothing for — not
      // asked again sooner, or every run would ask the same day (and count every sum again) for nothing.
      const still = new Set(this.deps.needed())
      for (const day of answered)
        if (still.has(day)) this.emptyUntil.set(day, this.now() + DAY_RETRY_MS)
      log.info(`[rates] kept the rates of ${kept} day(s), fixed on ${written} record(s)`)
    }
    if (kept || written) this.deps.changed()
    return kept
  }
}
