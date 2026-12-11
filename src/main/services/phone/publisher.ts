/**
 * The publishing half of «Телефон»: state, scheduling (scheduler.ts), one publish at a time (publish-once.ts) and the
 * wipe left over from an offline «Від’єднати» (retried whether publishing is on or off). PhoneService adds the
 * settings actions on top.
 */
import { PhoneNetworkError, type PhoneFetch } from '@shared/domain/phone/client'
import type { PhoneCloudAuto, PhoneCloudStatus, PhoneCloudStep } from '@shared/domain/phone/cloud'
import type { PhoneState, PhoneStatus } from '@shared/domain/phone/status'
import { log } from '../../core/logger'
import { now as clock, UserError } from '../../core/util'
import type { BundleSource } from './cloudflare/bundle'
import type { CloudflareFetch } from './cloudflare/client'
import { workerUrl } from './cloudflare/deploy'
import { describeFailure, logLine } from './errors'
import { InboxRunner, PULL_MS, type PhoneInboxDeps } from './inbox/runner'
import { FOREIGN_MACHINE, PhoneKeyring, type Cipher, type PhoneKeys } from './keys'
import { publishOnce, wipeAt, writerFor, type PhoneStore, type WipeResult } from './publish-once'
import { PublishScheduler, RETRY_MS, START_DELAY_MS } from './scheduler'
import { NOT_SET_UP, UNAVAILABLE_IN_SANDBOX } from './setup'
import type { PhoneSources } from './sources'

export interface PhoneDeps {
  store: PhoneStore
  cipher: Cipher
  fetch: PhoneFetch
  /** The Cloudflare API (setting the storage up from Vault): Electron's net, or the fake one in automated runs. */
  cloudflare: CloudflareFetch
  /** The phone app and the Worker shipped with this build. */
  bundle: BundleSource
  mode: 'live' | 'quiet' | 'off'
  /**
   * After an update of Vault the storage takes the new Worker and phone app by itself (PhoneCloudActions): on in the
   * installed app, off in automated runs unless they ask for it, never in «Тестовий режим». Absent — off.
   */
  autoUpdate?: boolean
  /** The app's API (only read methods are used). */
  sources: () => PhoneSources
  appVersion: string
  emit: (status: PhoneStatus) => void
  /**
   * A cheap mark of the database's state (SQLite `total_changes()`): while it, the day and the sections are the same
   * as at the last publish, nothing is built at all — the main thread is not spent on an unchanged base.
   */
  fingerprint?: () => string
  /** Adding from the phone (absent — Vault takes nothing from it: unit tests of publishing). */
  inbox?: PhoneInboxDeps
  /** Copies a secret and clears the clipboard later (SecretClipboard). */
  copySecret?: (text: string) => Promise<void>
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
  /** What Vault is doing in Cloudflare now. */
  protected cloudStep: PhoneCloudStep | null = null
  /** The update Vault runs by itself after an update of Vault. */
  protected auto: PhoneCloudAuto = { state: 'idle', reason: null }
  /** The fingerprint of the base the last publish (or «unchanged») saw, and the hash it left. */
  private seen: { print: string; hash: string | null } | null = null
  /** data:changed events so far: part of the fingerprint (a restored backup reopens the connection). */
  private changes = 0
  protected readonly inbox: InboxRunner | null
  private pulling: ReturnType<typeof setInterval> | null = null
  /** Quitting: the last publish takes nothing from the phone (a record half-added at exit would be refused later). */
  private quitting = false

  constructor(protected readonly deps: PhoneDeps) {
    this.store = deps.store
    this.keys = new PhoneKeyring(deps.store, deps.cipher)
    this.now = deps.now ?? clock
    this.when = new PublishScheduler(() => void this.serial(() => this.run(false)), this.now)
    this.inbox = deps.inbox
      ? new InboxRunner(deps.inbox, () => this.store.phone.sections, this.now)
      : null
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
      pending: this.when.dirty,
      wipePending: cfg.wipePending,
      cloud: this.cloudStatus(),
      inbox: this.inbox?.status() ?? { supported: null, applied: 0, rejected: 0, lastAt: null }
    }
  }

  /**
   * Vault publishes to the Worker it created: its record is finished and the address and owner key are that Worker's.
   * A record without that (a setup that stopped, a storage forgotten, a failed switch from another one) is `partial`.
   */
  protected cloudAttached(): boolean {
    const rec = this.store.phone.cloud
    if (!rec?.version || !rec.subdomain) return false
    return this.store.phone.url === workerUrl(rec) && this.keys.hasOwner()
  }

  protected cloudStatus(): PhoneCloudStatus {
    const rec = this.store.phone.cloud
    const shipped = this.deps.bundle.version()
    const ready = this.cloudAttached()
    return {
      state: !rec ? 'none' : ready ? 'ready' : 'partial',
      token: this.keys.hasCloudToken(),
      updateAvailable: ready && !!shipped && rec?.version !== shipped,
      step: this.cloudStep,
      bundled: !!shipped,
      auto: { ...this.auto }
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

  /** Once the database is open: a publish (or the pending wipe) shortly after the start, and the safety net. */
  start(): void {
    if (this.deps.mode === 'off') return
    if (this.active()) {
      this.state = 'idle'
      this.when.soon(START_DELAY_MS)
    } else if (this.store.phone.wipePending) this.when.at(START_DELAY_MS)
    this.when.startSafetyNet(() => {
      if (this.active()) this.when.changed()
      else if (this.store.phone.wipePending) this.when.at(0)
    })
    if (this.inbox) {
      this.pulling = setInterval(() => void this.serial(() => this.pull()), PULL_MS)
      this.pulling.unref?.()
    }
  }

  stop(): void {
    this.when.cancel()
    this.when.stopSafetyNet()
    if (this.pulling) clearInterval(this.pulling)
    this.pulling = null
  }

  /** Between publishes: what the phone added; new records go out at once. */
  protected async pull(): Promise<void> {
    const keys = this.keys.get()
    if (!this.inbox || !keys || this.quitting || !this.active() || this.store.phone.wipePending)
      return
    const before = this.inbox.supported
    const added = await this.inbox.take(
      writerFor(this.deps.fetch, this.store.phone, keys.owner),
      keys
    )
    // New records, or the Worker has just got the inbox («Оновити сховище»): the phone needs a new snapshot.
    if (added || (before !== true && this.inbox.supported)) {
      this.seen = null
      this.when.soon()
    }
    this.deps.emit(this.status())
  }

  /** Data changed somewhere in Vault: publish once things are quiet, but never wait longer than MAX_WAIT_MS. */
  changed(): void {
    this.changes++
    if (this.active()) this.when.changed()
  }

  /** Quitting: changes not published yet go out, waiting at most `waitMs`. */
  async flush(waitMs: number): Promise<void> {
    this.stop()
    this.quitting = true
    if (!this.when.dirty || !this.active()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([
      this.serial(() => this.run(false)),
      new Promise<void>((r) => (timer = setTimeout(r, waitMs)))
    ])
    clearTimeout(timer)
  }

  protected warn = (what: string, e: unknown): void => log.warn(`[phone] ${what}`, logLine(e))

  /** Before a wipe (disconnect, forget, a new address): what the phone added is taken first, not wiped. */
  protected async takeBeforeWipe(keys: PhoneKeys): Promise<void> {
    const { url, installId, wipePending } = this.store.phone
    if (!this.inbox || this.quitting || !url || !installId || wipePending || this.conflict) return
    await this.inbox.take(writerFor(this.deps.fetch, this.store.phone, keys.owner), keys)
  }

  /** Wipes the copy at the saved address (the wipe «Від’єднати» could not do); `failed` — still pending. */
  protected async wipeSaved(keys: PhoneKeys): Promise<WipeResult> {
    const { url, installId } = this.store.phone
    if (!url || !installId) return 'wiped'
    const result = await wipeAt(this.deps.fetch, { url, owner: keys.owner, installId }, this.warn)
    this.store.updatePhone(
      result === 'failed' ? { wipePending: true } : { wipePending: false, readerSent: false }
    )
    return result
  }

  private print(): string | null {
    if (!this.deps.fingerprint) return null
    const { sections } = this.store.phone
    const day = new Date(this.now()).toDateString()
    return `${this.changes}|${this.deps.fingerprint()}|${day}|${sections.join(',')}`
  }

  protected async run(force: boolean): Promise<void> {
    const keys = this.keys.get()
    if (!keys || this.deps.mode === 'off') return
    if (!force && !this.active()) {
      // Publishing is off, but a copy that «Від’єднати» could not wipe is still in the cloud.
      if (this.store.phone.wipePending && (await this.wipeSaved(keys)) === 'failed')
        this.when.at(RETRY_MS)
      this.deps.emit(this.status())
      return
    }
    this.when.cancel()
    const print = this.print()
    const { lastHash } = this.store.phone
    if (!force && print !== null && this.seen?.print === print && this.seen.hash === lastHash) {
      this.when.taken()
      return
    }
    this.when.taken()
    this.setState('publishing', null)
    try {
      if (this.store.phone.wipePending && (await this.wipeSaved(keys)) === 'failed')
        throw new PhoneNetworkError('wipe failed')
      // What the phone added goes out in this same snapshot.
      const inbox = this.quitting ? null : this.inbox
      await inbox?.take(writerFor(this.deps.fetch, this.store.phone, keys.owner), keys)
      await this.publish(keys, force)
      // The first publish claims the address: only now may the inbox be asked (then the phone learns it can add).
      if (inbox && inbox.supported === null) {
        await inbox.take(writerFor(this.deps.fetch, this.store.phone, keys.owner), keys)
        if (inbox.supported) await this.publish(keys, false)
      }
      this.seen = print === null ? null : { print, hash: this.store.phone.lastHash }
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

  private async publish(keys: PhoneKeys, force: boolean): Promise<void> {
    const sources = this.deps.sources()
    await publishOnce({
      store: this.store,
      fetch: this.deps.fetch,
      sources,
      appVersion: this.deps.appVersion,
      keys,
      at: this.now(),
      force,
      inbox: await this.inbox?.info(keys, sources, this.store.phone.sections)
    })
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
