/**
 * What the phone keeps (IndexedDB, this origin only): the pairing — address, read token and the data key as a
 * non-extractable CryptoKey —, the last downloaded snapshot, still encrypted, and what was added here and waits for
 * Vault (the outbox). «Від’єднати» wipes it all; what never reached Vault is kept aside («lost») until it is copied.
 */
import type { OutboxEntry, OutboxStorage } from '@shared/domain/phone'

export interface StoredPairing {
  url: string
  read: string
  key: CryptoKey
}

export interface StoredCopy {
  id: string
  chunks: string[]
  /** `createdAt` of the snapshot inside: an older one from the server is refused. */
  createdAt: number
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
  wipe(): Promise<void>
}

/** The outbox's port over the phone's storage; `live` false — the pairing is gone, nothing is written any more. */
export const outboxStorage = (storage: PhoneStorage, live: () => boolean): OutboxStorage => ({
  load: () => storage.outbox(),
  save: async (entries) => {
    if (live()) await storage.saveOutbox(entries)
  },
  setAside: async (entries) => {
    if (live()) await storage.saveLost([...(await storage.lost()), ...entries])
  }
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

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = (): void => void request.result.createObjectStore(STORE)
      request.onsuccess = (): void => resolve(request.result)
      request.onerror = (): void => reject(request.error ?? new Error('indexeddb'))
    })
    return this.db
  }

  private async run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await this.open()
    return done(action(db.transaction(STORE, mode).objectStore(STORE)))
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

  async wipe(): Promise<void> {
    await this.run('readwrite', (s) => s.clear())
  }
}
