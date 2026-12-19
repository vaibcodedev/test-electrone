/**
 * The phone app's state: pairing, the cached copy, refreshing, disconnecting. No DOM and no React here — storage and
 * fetch come in through the constructor (tests run it against the Worker's handler).
 */
import {
  decodePairingCode,
  importDataKey,
  PhoneCryptoError,
  PhoneDataError,
  PhoneHttpError,
  PhoneNetworkError,
  PhoneReader,
  readSnapshot,
  type OutboxEntry,
  type PhoneFetch,
  type PhoneOpInput,
  type PhoneSnapshot
} from '@shared/domain/phone'
import type { PhoneTimer, TimerTarget } from '../model/timer'
import * as say from './controller-text'
import { OutboxController } from './outbox-controller'
import { discardTimer, startTimer, stopTimer, unsentTimer } from './phone-timer'
import type { PhoneStorage, StoredPairing } from './storage'

export type ReadyState = {
  status: 'ready'
  /** null — Vault has published nothing yet (or the first download is still running). */
  snapshot: PhoneSnapshot | null
  syncing: boolean
  error: string | null
  /** Adding on this phone (the outbox of this pairing). */
  outbox: OutboxController
  /** Kept by another version of the app and not taken by this one: shown to be copied (PhoneOutbox.load). */
  lost: OutboxEntry[]
  /** The phone's own running timer (model/timer.ts), or null. */
  timer: PhoneTimer | null
}

export type UnpairedState = {
  status: 'unpaired'
  notice: string | null
  /** Added here, never applied by Vault when the phone was disconnected: shown to be copied. */
  lost: OutboxEntry[]
}

export * from './controller-text'

export type PhoneAppState = { status: 'loading' } | UnpairedState | ReadyState

/** After Vault applied something: its newer snapshot is published right after the answer. */
const APPLIED_REFRESH_MS = 4000

function failureText(e: unknown): string {
  if (e instanceof PhoneNetworkError) return say.OFFLINE
  if (e instanceof PhoneCryptoError) return say.UNREADABLE
  if (e instanceof PhoneDataError) return say.OUTDATED
  return say.FAILED
}

const unauthorized = (e: unknown): boolean => e instanceof PhoneHttpError && e.status === 401

export class PhoneController {
  private state: PhoneAppState = { status: 'loading' }
  private readonly listeners = new Set<() => void>()
  private paired: StoredPairing | null = null
  /** The id of the snapshot on screen: unchanged ones are not downloaded again. */
  private shownId: string | null = null
  /**
   * When the Worker committed the snapshot on screen (its own clock, not the computer's: a computer clock set back
   * must not make every new snapshot look older). null — not known (a copy kept by an older version of the app).
   */
  private shownAt: number | null = null
  /** Bumped by pairing and wiping: an answer that arrives afterwards is dropped. */
  private epoch = 0
  private running: Promise<void> | null = null
  private outbox: OutboxController | null = null
  private appliedTimer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly storage: PhoneStorage,
    private readonly fetchFn: PhoneFetch,
    /** The address the app was opened from: the only one it may call (CSP). */
    private readonly origin: string
  ) {}

  getState = (): PhoneAppState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  private set(state: PhoneAppState): void {
    this.state = state
    for (const l of this.listeners) l()
  }

  private patch(patch: Partial<ReadyState>): void {
    if (this.state.status === 'ready') this.set({ ...this.state, ...patch })
  }

  /** The outbox of a pairing; Vault applying something asks for the newer snapshot that has it a little later. */
  private async openOutbox(pairing: StoredPairing): Promise<OutboxController> {
    this.outbox?.close()
    const outbox = new OutboxController(this.storage, this.fetchFn, pairing, {
      disconnected: () => void this.disconnect(say.DISCONNECTED),
      applied: () => {
        clearTimeout(this.appliedTimer)
        this.appliedTimer = setTimeout(() => void this.refresh(), APPLIED_REFRESH_MS)
      }
    })
    this.outbox = outbox
    await outbox.load()
    return outbox
  }

  /** Reads what the phone kept (works offline), then asks for a newer copy. */
  async start(): Promise<void> {
    try {
      this.paired = await this.storage.pairing()
      if (!this.paired)
        return this.set({ status: 'unpaired', notice: null, lost: await this.storage.lost() })
      const copy = await this.storage.copy()
      let snapshot: PhoneSnapshot | null = null
      if (copy) {
        try {
          snapshot = await readSnapshot(copy.id, copy.chunks, this.paired.key)
          this.shownId = copy.id
          this.shownAt = copy.committedAt ?? null
        } catch {
          await this.storage.saveCopy(null)
        }
      }
      const outbox = await this.openOutbox(this.paired)
      const lost = await this.storage.lost()
      const timer = await this.storage.timer()
      this.set({ status: 'ready', snapshot, syncing: false, error: null, outbox, lost, timer })
    } catch {
      return this.set({ status: 'unpaired', notice: say.STORAGE_FAILED, lost: [] })
    }
    await this.refresh()
  }

  /** Checks the code with the Worker and remembers it; the error text, or null when the phone is paired. */
  async pair(code: string): Promise<string | null> {
    const payload = decodePairingCode(code)
    if (!payload) return say.BAD_PAIRING
    if (payload.url !== this.origin) return say.OTHER_ADDRESS
    let pairing: StoredPairing
    try {
      const key = await importDataKey(payload.key)
      pairing = { url: payload.url, read: payload.read, key }
      await new PhoneReader(this.fetchFn, pairing).current()
      await this.storage.wipe()
      await this.storage.savePairing(pairing)
      this.epoch++
      this.running = null
      this.paired = pairing
      this.shownId = null
      this.shownAt = null
    } catch (e) {
      if (unauthorized(e)) return say.NOT_ACCEPTED
      if (e instanceof PhoneNetworkError) return say.OFFLINE
      return e instanceof PhoneHttpError ? say.FAILED : say.STORAGE_FAILED
    }
    let outbox: OutboxController
    try {
      outbox = await this.openOutbox(pairing)
    } catch {
      return say.STORAGE_FAILED
    }
    // A new pairing starts with a wiped storage: what was kept aside before is gone with it.
    const fresh = { snapshot: null, syncing: false, error: null, lost: [], timer: null }
    this.set({ status: 'ready', ...fresh, outbox })
    void this.refresh()
    return null
  }

  /** A newer copy, then sending what was added here (and asking what became of it). */
  refresh(): Promise<void> {
    this.running ??= this.sync()
      .then(() => this.flush())
      .finally(() => (this.running = null))
    return this.running
  }

  private async flush(): Promise<void> {
    if (this.state.status === 'ready') await this.state.outbox.flush(this.state.snapshot)
  }

  /** Something sent waits for Vault's answer: worth asking again while the app is open. */
  waiting(): boolean {
    return (
      this.state.status === 'ready' &&
      this.state.outbox.getView().entries.some((e) => e.state !== 'rejected')
    )
  }

  /** Queues what a form made and sends it (offline it waits on the phone). */
  async add(input: PhoneOpInput): Promise<OutboxEntry | null> {
    if (this.state.status !== 'ready') return null
    return this.state.outbox.add(input, this.state.snapshot)
  }

  /** A tick in a checklist run (from the snapshot, or one started here). */
  async tick(
    target: { run: string } | { startOp: string } | { card: string },
    item: string,
    done: boolean
  ): Promise<void> {
    if (this.state.status === 'ready')
      await this.state.outbox.tick(target, item, done, this.state.snapshot)
  }

  /** «Старт» (lib/phone-timer.ts): a timer running elsewhere is stopped first and its time sent. */
  async startTimer(target: TimerTarget, now = Date.now()): Promise<void> {
    if (this.state.status !== 'ready') return
    this.patch({ timer: await startTimer(this.state, this.storage, target, now) })
  }

  /** «Стоп»: the time goes to Vault like anything added here; false — under a minute, nothing kept. */
  async stopTimer(now = Date.now()): Promise<boolean> {
    if (this.state.status !== 'ready') return false
    const sent = await stopTimer(this.state, this.storage, now)
    this.patch({ timer: null })
    return sent
  }

  /** «Не записувати» of a forgotten timer: it stops, its time goes nowhere. */
  async discardTimer(): Promise<void> {
    if (this.state.status !== 'ready') return
    await discardTimer(this.state, this.storage)
    this.patch({ timer: null })
  }

  /** Lets go of what never reached Vault before the phone was disconnected, or what this app could not take. */
  async forgetLost(): Promise<void> {
    if (this.state.status === 'loading') return
    this.set({ ...this.state, lost: [] })
    await this.storage.saveLost([]).catch(() => undefined)
  }

  private async sync(): Promise<void> {
    const pairing = this.paired
    if (!pairing || this.state.status !== 'ready') return
    const epoch = this.epoch
    this.patch({ syncing: true })
    try {
      const loaded = await new PhoneReader(this.fetchFn, pairing).load(this.shownId)
      if (epoch !== this.epoch || this.state.status !== 'ready') return
      if (!loaded) return this.patch({ syncing: false, error: null })
      const at = loaded.meta.committedAt
      if (this.state.snapshot && this.shownAt !== null && at < this.shownAt)
        return this.patch({ syncing: false, error: say.STALE })
      this.shownId = loaded.meta.id
      this.shownAt = at
      this.patch({ snapshot: loaded.snapshot, syncing: false, error: null })
      this.state.outbox.seen(loaded.snapshot)
      // Not cached — still on screen; the next start downloads it again.
      await this.storage
        .saveCopy({
          id: loaded.meta.id,
          chunks: loaded.chunks,
          createdAt: loaded.snapshot.createdAt,
          committedAt: at
        })
        .catch(() => undefined)
      // Disconnected while it was being written: nothing may stay.
      if (epoch !== this.epoch && !this.paired) await this.storage.wipe()
    } catch (e) {
      if (epoch !== this.epoch) return
      if (unauthorized(e)) return this.disconnect(say.DISCONNECTED)
      this.patch({ syncing: false, error: failureText(e) })
    }
  }

  /**
   * Forgets everything on this phone — except what was added here and never reached Vault's database: that is kept
   * aside and shown, so it can be copied before it goes (forgetLost).
   */
  async disconnect(notice: string | null = null): Promise<void> {
    if (this.state.status === 'unpaired') return
    this.epoch++
    this.paired = null
    this.shownId = null
    this.shownAt = null
    clearTimeout(this.appliedTimer)
    // A running timer's time never reached Vault either: kept aside with the rest, to be copied.
    const running = this.state.status === 'ready' ? this.state.timer : null
    const unsent = [...(this.outbox?.unsent() ?? []), ...unsentTimer(running, Date.now())]
    this.outbox?.close()
    this.outbox = null
    const lost = [...(await this.storage.lost().catch(() => [])), ...unsent]
    this.set({ status: 'unpaired', notice, lost })
    await this.storage.wipe().catch(() => undefined)
    await this.storage.saveLost(lost).catch(() => undefined)
  }
}
