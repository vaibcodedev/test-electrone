/**
 * What the phone keeps (IndexedDB, this origin only): the pairing — address, read token and the data key as a
 * non-extractable CryptoKey —, the last downloaded snapshot, still encrypted, and what was added here and waits for
 * Vault (the outbox). «Від’єднати» wipes it all; what never reached Vault is kept aside («lost») until it is copied.
 */
import type { OutboxEntry, OutboxStorage } from '@shared/domain/phone'
import type { PhoneTimer } from '../model/timer'

export interface StoredPairing {
  url: string
  read: string
  key: CryptoKey
}

export interface StoredCopy {
  id: string
  chunks: string[]
  /** `createdAt` of the snapshot inside (the computer's clock). */
  createdAt: number
  /** When the Worker committed it (its clock): an older one from the server is refused. Absent — kept by an older app. */
  committedAt?: number
}

export interface PhoneStorage {
  pairing(): Promise<StoredPairing | null>
  copy(): Promise<StoredCopy | null>
  savePairing(pairing: StoredPairing): Promise<void>
  saveCopy(copy: StoredCopy | null): Promise<void>
  /** What was added here and waits for Vault (PhoneOutbox's storage). */
  outbox(): Promise<OutboxEntry[]>
  saveOutbox(entries: OutboxEntry[]): Promise<void>
  /** Added here but never applied when the phone was disconnected: shown until the person lets them go. */
  lost(): Promise<OutboxEntry[]>
  saveLost(entries: OutboxEntry[]): Promise<void>
  /** The phone's running timer (model/timer.ts): its start moment, nothing else. */
  timer(): Promise<PhoneTimer | null>
  saveTimer(timer: PhoneTimer | null): Promise<void>
  wipe(): Promise<void>
}

/**
 * `fn` alone among the copies of the app open on this phone (a tab and the installed app share the storage): Web Locks,
 * held until `fn` settles. Without them (an old browser) — as it is: one copy is the usual case.
 */
export async function exclusive<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? await locks.request(name, fn) : fn()
}

/** The outbox's port over the phone's storage; `live` false — the pairing is gone, nothing is written any more. */
export const outboxStorage = (storage: PhoneStorage, live: () => boolean): OutboxStorage => ({
  load: () => storage.outbox(),
  save: async (entries) => {
    if (live()) await storage.saveOutbox(entries)
  },
  setAside: async (entries) => {
    if (live()) await storage.saveLost([...(await storage.lost()), ...entries])
  },
  exclusive: (fn) => exclusive('vault-phone-outbox', fn)
})

const DB = 'vault-phone'
const STORE = 'kv'

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = (): void => resolve(request.result)
    request.onerror = (): void => reject(request.error ?? new Error('indexeddb'))
  })

export class IdbStorage implements PhoneStorage {
  private db: Promise<IDBDatabase> | null = null

  /**
   * One connection while it works. A failed opening is not kept (the next call tries again), nor is a connection the
   * browser closed (storage cleared, iOS under memory pressure) or that a newer copy of the app asks to give up.
   */
  private open(): Promise<IDBDatabase> {
    if (this.db) return this.db
    const opening: Promise<IDBDatabase> = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = (): void => void request.result.createObjectStore(STORE)
      request.onsuccess = (): void => {
        const db = request.result
        db.onclose = (): void => this.forget(opening)
        db.onversionchange = (): void => {
          db.close()
          this.forget(opening)
        }
        resolve(db)
      }
      request.onerror = (): void => reject(request.error ?? new Error('indexeddb'))
    }).catch((e: unknown) => {
      this.forget(opening)
      throw e
    })
    this.db = opening
    return opening
  }

  private forget(connection: Promise<IDBDatabase>): void {
    if (this.db === connection) this.db = null
  }

  private async run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const connection = this.open()
    const db = await connection
    let tx: IDBTransaction
    try {
      tx = db.transaction(STORE, mode)
    } catch (e) {
      // Closed under us before `close` arrived: once more on a fresh connection.
      if (!(e instanceof DOMException && e.name === 'InvalidStateError')) throw e
      this.forget(connection)
      tx = (await this.open()).transaction(STORE, mode)
    }
    return done(action(tx.objectStore(STORE)))
  }

  async pairing(): Promise<StoredPairing | null> {
    return ((await this.run('readonly', (s) => s.get('pairing'))) as StoredPairing) ?? null
  }

  async copy(): Promise<StoredCopy | null> {
    return ((await this.run('readonly', (s) => s.get('copy'))) as StoredCopy) ?? null
  }

  async savePairing(pairing: StoredPairing): Promise<void> {
    await this.run('readwrite', (s) => s.put(pairing, 'pairing'))
  }

  async saveCopy(copy: StoredCopy | null): Promise<void> {
    if (copy) await this.run('readwrite', (s) => s.put(copy, 'copy'))
    else await this.run('readwrite', (s) => s.delete('copy'))
  }

  async outbox(): Promise<OutboxEntry[]> {
    return ((await this.run('readonly', (s) => s.get('outbox'))) as OutboxEntry[]) ?? []
  }

  async saveOutbox(entries: OutboxEntry[]): Promise<void> {
    await this.run('readwrite', (s) => s.put(entries, 'outbox'))
  }

  async lost(): Promise<OutboxEntry[]> {
    return ((await this.run('readonly', (s) => s.get('lost'))) as OutboxEntry[]) ?? []
  }

  async saveLost(entries: OutboxEntry[]): Promise<void> {
    if (entries.length) await this.run('readwrite', (s) => s.put(entries, 'lost'))
    else await this.run('readwrite', (s) => s.delete('lost'))
  }

  async timer(): Promise<PhoneTimer | null> {
    return ((await this.run('readonly', (s) => s.get('timer'))) as PhoneTimer) ?? null
  }

  async saveTimer(timer: PhoneTimer | null): Promise<void> {
    if (timer) await this.run('readwrite', (s) => s.put(timer, 'timer'))
    else await this.run('readwrite', (s) => s.delete('timer'))
  }

  async wipe(): Promise<void> {
    await this.run('readwrite', (s) => s.clear())
  }
}
