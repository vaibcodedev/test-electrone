/**
 * The publishing half of «Телефон»: state, scheduling (scheduler.ts) and one publish at a time (publish-once.ts).
 * PhoneService adds the settings actions on top.
 */
import type { PhoneFetch } from '@shared/domain/phone/client'
import type { PhoneState, PhoneStatus } from '@shared/domain/phone/status'
import { log } from '../../core/logger'
import { now as clock, UserError } from '../../core/util'
import { describeFailure, logLine } from './errors'
import { FOREIGN_MACHINE, PhoneKeyring, type Cipher, type PhoneKeys } from './keys'
import { publishOnce, type PhoneStore } from './publish-once'
import { PublishScheduler, RETRY_MS, START_DELAY_MS } from './scheduler'
import { NOT_SET_UP, UNAVAILABLE_IN_SANDBOX } from './setup'
import type { PhoneSources } from './sources'

export interface PhoneDeps {
  store: PhoneStore
  cipher: Cipher
  fetch: PhoneFetch
  mode: 'live' | 'quiet' | 'off'
  /** The app's API (only read methods are used). */
  sources: () => PhoneSources
  appVersion: string
  emit: (status: PhoneStatus) => void
  now?: () => number
}

export class PhonePublisher {
  protected readonly keys: PhoneKeyring
  protected readonly store: PhoneStore
  protected readonly now: () => number
  protected state: PhoneState = 'off'
  protected error: string | null = null
  protected conflict = false
  protected readonly when: PublishScheduler
  protected chain: Promise<unknown> = Promise.resolve()

  constructor(protected readonly deps: PhoneDeps) {
    this.store = deps.store
    this.keys = new PhoneKeyring(deps.store, deps.cipher)
    this.now = deps.now ?? clock
    this.when = new PublishScheduler(() => void this.serial(() => this.run(false)), this.now)
  }

  status(): PhoneStatus {
    const cfg = this.store.phone
    const available = this.deps.mode !== 'off'
    const unreadable = this.keys.unreadable()
    return {
      available,
      unavailable: available ? null : UNAVAILABLE_IN_SANDBOX,
      configured: cfg.url !== null && this.keys.hasOwner(),
      url: cfg.url,
      enabled: cfg.enabled,
      sections: cfg.sections,
      state: unreadable ? 'error' : this.state,
      error: unreadable ? FOREIGN_MACHINE : this.error,
      conflict: this.conflict,
      lastPublishedAt: cfg.lastPublishedAt,
      lastSize: cfg.lastSize,
      pending: this.when.dirty
    }
  }

  protected setState(state: PhoneState, error: string | null): void {
    this.state = state
    this.error = error
    this.deps.emit(this.status())
  }

  /** Publishing makes sense now: available, set up, on, readable keys, no other writer. */
  protected active(): boolean {
    const { enabled, url } = this.store.phone
    const on = this.deps.mode !== 'off' && enabled && url !== null
    return on && this.keys.get() !== null && !this.conflict
  }

  protected serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn)
    this.chain = next.catch(() => undefined)
    return next
  }

  /** Once the database is open: a publish shortly after the start, and the safety net. */
  start(): void {
    if (this.deps.mode === 'off') return
    if (this.active()) {
      this.state = 'idle'
      this.when.soon(START_DELAY_MS)
    }
    this.when.startSafetyNet(() => this.changed())
  }

  stop(): void {
    this.when.cancel()
    this.when.stopSafetyNet()
  }

  /** Data changed somewhere in Vault: publish once things are quiet, but never wait longer than MAX_WAIT_MS. */
  changed(): void {
    if (this.active()) this.when.changed()
  }

  /** Quitting: changes not published yet go out, waiting at most `waitMs`. */
  async flush(waitMs: number): Promise<void> {
    this.stop()
    if (!this.when.dirty || !this.active()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([
      this.serial(() => this.run(false)),
      new Promise<void>((r) => (timer = setTimeout(r, waitMs)))
    ])
    clearTimeout(timer)
  }

  protected async run(force: boolean): Promise<void> {
    const keys = this.keys.get()
    if (!keys || this.deps.mode === 'off' || (!force && !this.active())) return
    this.when.cancel()
    this.when.taken()
    this.setState('publishing', null)
    try {
      await publishOnce({
        store: this.store,
        fetch: this.deps.fetch,
        sources: this.deps.sources(),
        appVersion: this.deps.appVersion,
        keys,
        at: this.now(),
        force
      })
      this.conflict = false
      this.setState('idle', null)
    } catch (e) {
      const f = describeFailure(e)
      log.warn('[phone] publish', logLine(e))
      this.when.failed()
      this.conflict = f.conflict
      this.setState('error', f.message)
      if (f.retry) this.when.at(RETRY_MS)
    }
  }

  protected ensureAvailable(): void {
    if (this.deps.mode === 'off') throw new UserError(UNAVAILABLE_IN_SANDBOX)
  }

  protected configured(): { url: string; keys: PhoneKeys } {
    this.ensureAvailable()
    const url = this.store.phone.url
    const keys = this.keys.get()
    if (!url || !keys) throw new UserError(NOT_SET_UP)
    return { url, keys }
  }
}
