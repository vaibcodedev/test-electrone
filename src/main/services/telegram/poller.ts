/**
 * Long polling while Vault runs: getUpdates waits up to 25 s for something new, each update is handled and its
 * offset saved (a restart never handles it twice). No network → waits 1, 2, 4… up to 60 s; 429 — as long as
 * Telegram asks; 409 (another poller or a webhook) — keeps retrying with the same backoff and says why; 401 — the
 * token was revoked: stops until a new one is saved. `stop()` aborts the request in flight.
 */
import type { TelegramState } from '@shared/domain/telegram'
import { log } from '../../core/logger'
import type { TelegramClient } from './client'
import { TelegramApiError } from './transport'
import type { TgUpdate } from './types'

export const BACKOFF = { firstMs: 1000, maxMs: 60_000 }

export const TOKEN_REVOKED =
  'Telegram не приймає токен — його відкликали або змінили в @BotFather. Вставте новий токен.'

export const CONFLICT =
  'Цього бота вже опитує інша програма чи інша копія Vault, або для нього ввімкнено вебхук. Залиште бота лише тут — Vault повторить спробу сам.'

export interface PollerDeps {
  client: TelegramClient
  offset: { get(): number | null; set(next: number): void }
  /** Throws only when `signal` aborted mid-way: the update is not marked handled and comes again next time. */
  handle: (update: TgUpdate, signal: AbortSignal) => Promise<void>
  state: (state: TelegramState, error: string | null) => void
  /** Waits `ms`, or less when the signal aborts (tests pass an instant one). */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>
}

export const backoffMs = (failures: number): number =>
  Math.min(BACKOFF.maxMs, BACKOFF.firstMs * 2 ** Math.max(0, failures - 1))

export function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timer = setTimeout(done, ms)
    function done(): void {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    signal.addEventListener('abort', done, { once: true })
  })
}

function problemOf(e: unknown, waitMs: number): string {
  const later = `повторю за ${Math.round(waitMs / 1000)} с`
  if (e instanceof TelegramApiError) {
    if (e.status === 409) return CONFLICT
    if (e.status === 429) return `Telegram просить зачекати — ${later}.`
    return `Telegram відповів помилкою (${e.status}) — ${later}.`
  }
  return `Немає зв’язку з Telegram — ${later}.`
}

export class TelegramPoller {
  private controller: AbortController | null = null
  /** The loop of the current start; the next start waits for the old one to end. */
  private loop: Promise<void> = Promise.resolve()

  constructor(private readonly deps: PollerDeps) {}

  /** A message is being handled right now (quitting waits for it). */
  handling = false

  get running(): boolean {
    return this.controller !== null
  }

  start(): void {
    if (this.controller) return
    const controller = new AbortController()
    this.controller = controller
    const previous = this.loop
    this.loop = previous.then(() => this.run(controller.signal))
  }

  stop(): void {
    this.controller?.abort()
    this.controller = null
  }

  /** Resolves once the loop has ended (tests; a restart chains on it by itself). */
  async idle(): Promise<void> {
    await this.loop
  }

  private async run(signal: AbortSignal): Promise<void> {
    const sleep = this.deps.sleep ?? abortableSleep
    let failures = 0
    this.deps.state('starting', null)
    while (!signal.aborted) {
      try {
        const updates = await this.deps.client.getUpdates(this.deps.offset.get(), signal)
        if (signal.aborted) break
        failures = 0
        this.deps.state('running', null)
        for (const update of updates) {
          this.handling = true
          try {
            await this.deps.handle(update, signal)
          } catch (e) {
            if (signal.aborted) break
            log.warn('[telegram] update failed', e instanceof Error ? e.name : typeof e)
          } finally {
            this.handling = false
          }
          this.deps.offset.set(update.update_id + 1)
          if (signal.aborted) break
        }
      } catch (e) {
        if (signal.aborted) break
        if (e instanceof TelegramApiError && (e.status === 401 || e.status === 404)) {
          log.warn('[telegram] token refused', e.status)
          this.deps.state('error', TOKEN_REVOKED)
          if (this.controller?.signal === signal) this.controller = null
          return
        }
        failures += 1
        const retry = e instanceof TelegramApiError ? e.retryAfter : null
        const wait = retry ? Math.min(retry * 1000, 10 * BACKOFF.maxMs) : backoffMs(failures)
        log.warn('[telegram] getUpdates', e instanceof Error ? e.message : String(e))
        this.deps.state('error', problemOf(e, wait))
        await sleep(wait, signal)
      }
    }
    this.deps.state('off', null)
  }
}
