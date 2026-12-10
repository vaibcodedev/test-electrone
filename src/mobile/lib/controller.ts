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
  type PhoneFetch,
  type PhoneSnapshot
} from '@shared/domain/phone'
import type { PhoneStorage, StoredPairing } from './storage'

export type ReadyState = {
  status: 'ready'
  /** null — Vault has published nothing yet (or the first download is still running). */
  snapshot: PhoneSnapshot | null
  syncing: boolean
  error: string | null
}

export type PhoneAppState =
  { status: 'loading' } | { status: 'unpaired'; notice: string | null } | ReadyState

export const DISCONNECTED =
  'Телефон від’єднано у Vault. Дані з цього телефона стерто — відскануйте новий код, щоб підключитися знову.'
export const BAD_PAIRING =
  'Це не код для телефона. Він починається з «VAULT-PHONE-1.»: у Vault відкрийте Налаштування › Телефон › «Підключити телефон».'
export const OTHER_ADDRESS =
  'Цей код — для іншої адреси. Відкрийте застосунок за адресою сховища з Налаштувань › Телефон.'
export const NOT_ACCEPTED =
  'Сховище не прийняло код. У Vault натисніть «Опублікувати зараз» і відскануйте код ще раз.'
export const OFFLINE = 'Немає зв’язку зі сховищем.'
export const STALE = 'Сховище віддало старішу копію — лишаємо новішу, що вже є на телефоні.'
export const UNREADABLE =
  'Не вдалося розшифрувати копію. Відскануйте новий код із Vault: Налаштування › Телефон.'
export const OUTDATED =
  'Vault на комп’ютері новіший за цей застосунок. Оновіть його на комп’ютері: Налаштування › Телефон › «Оновити сховище».'
export const FAILED = 'Не вдалося оновити дані. Спробуйте пізніше.'
export const STORAGE_FAILED =
  'Браузер не дає зберігати дані (приватний режим?). Вимкніть його й відкрийте застосунок знову.'

function failureText(e: unknown): string {
  if (e instanceof PhoneNetworkError) return OFFLINE
  if (e instanceof PhoneCryptoError) return UNREADABLE
  if (e instanceof PhoneDataError) return OUTDATED
  return FAILED
}

const unauthorized = (e: unknown): boolean => e instanceof PhoneHttpError && e.status === 401

export class PhoneController {
  private state: PhoneAppState = { status: 'loading' }
  private readonly listeners = new Set<() => void>()
  private paired: StoredPairing | null = null
  /** The id of the snapshot on screen: unchanged ones are not downloaded again. */
  private shownId: string | null = null
  /** Bumped by pairing and wiping: an answer that arrives afterwards is dropped. */
  private epoch = 0
  private running: Promise<void> | null = null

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

  /** Reads what the phone kept (works offline), then asks for a newer copy. */
  async start(): Promise<void> {
    try {
      this.paired = await this.storage.pairing()
      if (!this.paired) return this.set({ status: 'unpaired', notice: null })
      const copy = await this.storage.copy()
      let snapshot: PhoneSnapshot | null = null
      if (copy) {
        try {
          snapshot = await readSnapshot(copy.id, copy.chunks, this.paired.key)
          this.shownId = copy.id
        } catch {
          await this.storage.saveCopy(null)
        }
      }
      this.set({ status: 'ready', snapshot, syncing: false, error: null })
    } catch {
      return this.set({ status: 'unpaired', notice: STORAGE_FAILED })
    }
    await this.refresh()
  }

  /** Checks the code with the Worker and remembers it; the error text, or null when the phone is paired. */
  async pair(code: string): Promise<string | null> {
    const payload = decodePairingCode(code)
    if (!payload) return BAD_PAIRING
    if (payload.url !== this.origin) return OTHER_ADDRESS
    try {
      const key = await importDataKey(payload.key)
      const pairing = { url: payload.url, read: payload.read, key }
      await new PhoneReader(this.fetchFn, pairing).current()
      await this.storage.wipe()
      await this.storage.savePairing(pairing)
      this.epoch++
      this.running = null
      this.paired = pairing
      this.shownId = null
    } catch (e) {
      if (unauthorized(e)) return NOT_ACCEPTED
      if (e instanceof PhoneNetworkError) return OFFLINE
      return e instanceof PhoneHttpError ? FAILED : STORAGE_FAILED
    }
    this.set({ status: 'ready', snapshot: null, syncing: false, error: null })
    void this.refresh()
    return null
  }

  refresh(): Promise<void> {
    this.running ??= this.sync().finally(() => (this.running = null))
    return this.running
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
      const shown = this.state.snapshot
      if (shown && loaded.snapshot.createdAt < shown.createdAt)
        return this.patch({ syncing: false, error: STALE })
      this.shownId = loaded.meta.id
      this.patch({ snapshot: loaded.snapshot, syncing: false, error: null })
      // Not cached — still on screen; the next start downloads it again.
      await this.storage
        .saveCopy({
          id: loaded.meta.id,
          chunks: loaded.chunks,
          createdAt: loaded.snapshot.createdAt
        })
        .catch(() => undefined)
      // Disconnected while it was being written: nothing may stay.
      if (epoch !== this.epoch && !this.paired) await this.storage.wipe()
    } catch (e) {
      if (epoch !== this.epoch) return
      if (unauthorized(e)) return this.disconnect(DISCONNECTED)
      this.patch({ syncing: false, error: failureText(e) })
    }
  }

  /** Forgets everything on this phone. */
  async disconnect(notice: string | null = null): Promise<void> {
    this.epoch++
    this.paired = null
    this.shownId = null
    this.set({ status: 'unpaired', notice })
    await this.storage.wipe().catch(() => undefined)
  }
}
