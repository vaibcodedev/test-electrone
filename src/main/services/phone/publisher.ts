/**
 * The publishing half of «Телефон»: state, scheduling (scheduler.ts), one publish at a time (publish-once.ts), taking
 * what the phone added (inbox/runner.ts — also with publishing off) and the wipe left over from an offline
 * «Від’єднати» (retried whether publishing is on or off). PhoneService adds the settings actions on top.
 */
import { PhoneNetworkError } from '@shared/domain/phone/client'
import type { PhoneCloudAuto, PhoneCloudStatus, PhoneCloudStep } from '@shared/domain/phone/cloud'
import type { PhoneState, PhoneStatus } from '@shared/domain/phone/status'
import { log } from '../../core/logger'
import { now as clock, UserError } from '../../core/util'
import { workerUrl } from './cloudflare/deploy'
import { describeFailure, logLine } from './errors'
import type { PhoneDeps } from './deps'
import { InboxRunner, PULL_MS } from './inbox/runner'
import { FOREIGN_MACHINE, PhoneKeyring, type PhoneKeys } from './keys'
import { publishOnce, wipeAt, writerFor, type PhoneStore, type WipeResult } from './publish-once'
import { PublishScheduler, RETRY_MS, START_DELAY_MS } from './scheduler'
import { NOT_SET_UP, UNAVAILABLE_IN_SANDBOX } from './setup'

export class PhonePublisher {
  protected readonly keys: PhoneKeyring
  protected readonly store: PhoneStore
  protected readonly now: () => number
  protected state: PhoneState = 'off'
  protected error: string | null = null
  protected conflict = false
  protected readonly when: PublishScheduler
  protected chain: Promise<unknown> = Promise.resolve()
  protected cloudStep: PhoneCloudStep | null = null // what Vault is doing in Cloudflare now
  /** «Оновити сховище» run by Vault itself after an update of Vault (PhoneCloudActions). */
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

  /**
   * The phone may be sending: its reader is registered (since the keys last changed), nothing is being wiped and no
   * other copy of Vault writes there. Publishing on or off: what the phone sent with the last snapshot is taken anyway.
   */
  private takesFromPhone(): boolean {
    const { url, readerSent, wipePending } = this.store.phone
    const on = this.deps.mode !== 'off' && url !== null && readerSent && !wipePending
    return on && !this.quitting && !this.conflict
  }

  /** Between publishes: what the phone added; new records go out at once (when publishing is on). */
  protected async pull(): Promise<void> {
    const keys = this.keys.get()
    if (!this.inbox || !keys || !this.takesFromPhone()) return
    const before = this.inbox.supported
    const added = await this.inbox.take(
      writerFor(this.deps.fetch, this.store.phone, keys.owner),
      keys
    )
    // New records, or the Worker has just got the inbox («Оновити сховище»): the phone needs a new snapshot.
    if (this.active() && (added || (before !== true && this.inbox.supported))) {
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

  /**
   * Before a wipe (disconnect, forget, a new address): everything the phone sent is taken first — a wipe never takes
   * the phone's records with it. False — it could not be (offline): the wipe waits.
   */
  protected async drainBeforeWipe(keys: PhoneKeys): Promise<boolean> {
    const { url, installId } = this.store.phone
    if (!this.inbox || !url || !installId || this.conflict) return true
    return this.inbox.drain(writerFor(this.deps.fetch, this.store.phone, keys.owner), keys)
  }

  /**
   * «Від’єднати» (now, or left over from an offline one): what the phone sent is taken, the copy at the saved address
   * wiped, and only then the read token and the data key are new — until then the phone may still send, and its
   * records are still opened with these keys. `failed` — still pending (`wipePending`), the keys as they were.
   */
  protected async wipeSaved(keys: PhoneKeys): Promise<WipeResult> {
    const { url, installId } = this.store.phone
    if (!url || !installId) return 'wiped'
    const drained = await this.drainBeforeWipe(keys)
    const result = drained
      ? await wipeAt(this.deps.fetch, { url, owner: keys.owner, installId }, this.warn)
      : 'failed'
    if (result === 'failed') {
      this.store.updatePhone({ wipePending: true })
      return result
    }
    this.keys.rotate()
    this.store.updatePhone({ wipePending: false, readerSent: false })
    return result
  }

  private print(): string | null {
    if (!this.deps.fingerprint) return null
    const { sections } = this.store.phone
    const day = new Date(this.now()).toDateString()
    return `${this.changes}|${this.deps.fingerprint()}|${day}|${sections.join(',')}`
  }

  protected async run(force: boolean): Promise<void> {
    let keys = this.keys.get()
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
      if (this.store.phone.wipePending) {
        if ((await this.wipeSaved(keys)) === 'failed') throw new PhoneNetworkError('wipe failed')
        // The wipe made new keys: the snapshot is sealed with those.
        keys = this.keys.get()
        if (!keys) return this.setState('idle', null)
      }
      // What the phone added goes out in this same snapshot.
      const inbox = this.quitting ? null : this.inbox
      await inbox?.take(writerFor(this.deps.fetch, this.store.phone, keys.owner), keys)
      await this.publish(keys, force)
      // The first publish claims the address: only now may the inbox be asked. None there — again without the key.
      if (inbox && inbox.supported === null) {
        await inbox.take(writerFor(this.deps.fetch, this.store.phone, keys.owner), keys)
        if (inbox.supported === false) await this.publish(keys, false)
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
