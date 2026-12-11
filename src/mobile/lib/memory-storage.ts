/** The phone's storage in memory: stories and tests (the app itself keeps everything in IndexedDB, storage.ts). */
import type { OutboxEntry } from '@shared/domain/phone'
import type { PhoneStorage, StoredCopy, StoredPairing } from './storage'

export class MemoryPhoneStorage implements PhoneStorage {
  paired: StoredPairing | null = null
  cached: StoredCopy | null = null
  queue: OutboxEntry[] = []
  aside: OutboxEntry[] = []

  pairing = async (): Promise<StoredPairing | null> => this.paired
  copy = async (): Promise<StoredCopy | null> => this.cached
  savePairing = async (p: StoredPairing): Promise<void> => void (this.paired = p)
  saveCopy = async (c: StoredCopy | null): Promise<void> => void (this.cached = c)
  outbox = async (): Promise<OutboxEntry[]> => structuredClone(this.queue)
  saveOutbox = async (e: OutboxEntry[]): Promise<void> => void (this.queue = structuredClone(e))
  lost = async (): Promise<OutboxEntry[]> => structuredClone(this.aside)
  saveLost = async (e: OutboxEntry[]): Promise<void> => void (this.aside = structuredClone(e))
  wipe = async (): Promise<void> => {
    this.paired = null
    this.cached = null
    this.queue = []
    this.aside = []
  }
}
