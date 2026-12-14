/**
 * «Курси валют»: the latest exchange rates, asked of a bank by Vault itself. At the start (when the stored ones are
 * older than `STALE_MS`) and then every few hours; offline — skipped quietly, asked again at the next check. Never
 * more often than the bank renews its list (`MIN_GAP_MS`), not even by «Оновити зараз». «Тестовий режим» — off (its
 * data never asks the bank); automated runs — a pretend bank and no schedule (only «Оновити зараз»). The log gets the
 * status only (which currencies, which bank), never an answer's body.
 */
import type { RatesApi } from '@shared/api'
import type {
  ExchangeRatesState,
  RateSource,
  RatesRefreshResult
} from '@shared/domain/exchange-rates'
import { log } from '../../core/logger'
import { PARSE } from './sources'
import type { ExchangeRateStore } from './store'
import type { RatesTransport } from './transport'
import type { DayRatesService } from './days'

export { ExchangeRateStore } from './store'

/** Rates older than this are asked again. */
export const STALE_MS = 6 * 3600_000
/** monobank renews its list at most once in 5 minutes: a source that answered is not asked again sooner. */
export const MIN_GAP_MS = 5 * 60_000
/** How often the schedule looks at the age of the rates. */
export const TICK_MS = 15 * 60_000
/** The first look after the start: the window comes up first. */
export const FIRST_TICK_MS = 10_000

/** live — the bank on a schedule; quiet — automated runs (a pretend bank, no schedule); off — «Тестовий режим». */
export type RatesMode = 'live' | 'quiet' | 'off'

export interface RatesDeps {
  store: Pick<ExchangeRateStore, 'all' | 'newest' | 'put'>
  transport: RatesTransport
  /** The rate of each record's day: started, stopped and run again along with these. */
  days?: Pick<DayRatesService, 'start' | 'stop' | 'fill' | 'afterChange'>
  mode: RatesMode
  /** «Підтягувати курси автоматично». */
  enabled: () => boolean
  /** New rates: plans and forms count with them. */
  changed: () => void
  now?: () => number
}

/** monobank first; the NBU's official rate when it does not answer. */
const ORDER: RateSource[] = ['monobank', 'nbu']

const MSG = {
  off: 'У тестовому режимі курси не підтягуються',
  disabled: 'Автоматичні курси вимкнено — увімкніть «Підтягувати курси автоматично»',
  offline:
    'Не вдалося оновити курси: немає зв’язку з банком. Перевірте інтернет — Vault спробує ще раз пізніше',
  failed: 'Не вдалося оновити курси: банк зараз не відповідає. Vault спробує ще раз пізніше',
  tooSoon: 'Банк оновлює курси раз на 5 хвилин — спробуйте трохи згодом'
} as const

export class RatesService {
  private readonly now: () => number
  private timers: ReturnType<typeof setTimeout>[] = []
  private inFlight: Promise<RatesRefreshResult> | null = null
  /** When each source last answered (any HTTP answer counts against the bank's limit; no answer does not). */
  private readonly answeredAt = new Map<RateSource, number>()
  private error: string | null = null
  private wasEnabled: boolean
  private readonly abort = new AbortController()

  constructor(private readonly deps: RatesDeps) {
    this.now = deps.now ?? Date.now
    this.wasEnabled = deps.enabled()
  }

  api(): RatesApi {
    return {
      state: async () => this.state(),
      refresh: () => this.refresh()
    }
  }

  /** The schedule (live only). */
  start(): void {
    this.deps.days?.start(FIRST_TICK_MS, TICK_MS)
    if (this.deps.mode !== 'live' || this.timers.length) return
    this.timers = [
      setTimeout(() => void this.tick(), FIRST_TICK_MS),
      setInterval(() => void this.tick(), TICK_MS)
    ]
  }

  stop(): void {
    for (const t of this.timers) clearTimeout(t)
    this.timers = []
    this.abort.abort()
    this.deps.days?.stop()
  }

  /** Any setting changed: switched on — the rates are checked now; on or off — plans count again. */
  settingsChanged(): void {
    const on = this.deps.enabled()
    if (on === this.wasEnabled) return
    this.wasEnabled = on
    this.error = null
    this.deps.changed()
    if (on && this.deps.mode === 'live') void this.tick()
    if (on) this.deps.days?.afterChange()
  }

  state(): ExchangeRatesState {
    const available = this.deps.mode !== 'off'
    const enabled = this.deps.enabled()
    return {
      enabled,
      available,
      rates: available && enabled ? this.deps.store.all() : [],
      error: available && enabled ? this.error : null
    }
  }

  /** «Оновити зараз» (and the schedule): one request at a time. */
  refresh(): Promise<RatesRefreshResult> {
    this.inFlight ??= this.run().finally(() => {
      this.inFlight = null
      // «Оновити зараз» also fills in the records still without a rate (in the background).
      void this.deps.days?.fill()
    })
    return this.inFlight
  }

  /** Asks only when the rates are older than `STALE_MS`; a failure is logged and left to the next check. */
  private async tick(): Promise<void> {
    try {
      if (!this.deps.enabled()) return
      const newest = this.deps.store.newest()
      if (newest !== null && this.now() - newest < STALE_MS) return
      await this.refresh()
    } catch (e) {
      log.error('[rates] check failed', e)
    }
  }

  private fail(message: string): RatesRefreshResult {
    return { ok: false, message, state: this.state() }
  }

  private async run(): Promise<RatesRefreshResult> {
    if (this.deps.mode === 'off') return this.fail(MSG.off)
    if (!this.deps.enabled()) return this.fail(MSG.disabled)
    const newest = this.deps.store.newest()
    // Just renewed: the bank has nothing newer yet.
    if (newest !== null && this.now() - newest < MIN_GAP_MS)
      return { ok: true, state: this.state() }
    let reached = false
    let asked = false
    for (const source of ORDER) {
      const last = this.answeredAt.get(source)
      if (last !== undefined && this.now() - last < MIN_GAP_MS) continue
      asked = true
      try {
        const reply = await this.deps.transport(source, this.abort.signal)
        reached = true
        this.answeredAt.set(source, this.now())
        const rates = reply.status === 200 ? PARSE[source](reply.body) : []
        if (!rates.length) {
          log.warn(
            `[rates] ${source}: ${reply.status === 200 ? 'no known rates' : `HTTP ${reply.status}`}`
          )
          continue
        }
        this.deps.store.put(rates, source, this.now())
        this.error = null
        log.info(`[rates] updated from ${source}: ${rates.map((r) => r.currency).join(', ')}`)
        this.deps.changed()
        return { ok: true, state: this.state() }
      } catch (e) {
        // No answer (RatesNetworkError) or anything else on the way: the next source, the next check.
        log.warn(`[rates] ${source}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    if (!asked) return this.fail(MSG.tooSoon)
    this.error = reached ? MSG.failed : MSG.offline
    return this.fail(this.error)
  }
}
