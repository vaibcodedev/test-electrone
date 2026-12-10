/**
 * The secrets of «Телефон» in config.json `secrets`, encrypted by the OS keychain (SecretBox / DPAPI): the owner key
 * (writes to the Worker), the read token and the data key (both also in the pairing code), and the Cloudflare API
 * token with the owner key of a Worker being deployed. Never in the renderer (except the pairing code on request), the
 * log, an error, an export or a backup.
 */
import { newDataKey } from '@shared/domain/phone/crypto'
import { randomToken } from '@shared/domain/phone/encoding'
import { UserError } from '../../core/util'

const OWNER = 'phone:owner'
const READ = 'phone:read'
const KEY = 'phone:key'
/** The Cloudflare API token: kept so «Оновити сховище» and «Видалити сховище» are one click. */
const CF_TOKEN = 'phone:cloudflare'
/** The owner key of a Worker Vault is deploying: it becomes the owner key once connected. */
const NEXT_OWNER = 'phone:owner-next'

export interface SecretStore {
  secret(key: string): string | null
  setSecret(key: string, value: string | null): void
}

export interface Cipher {
  encrypt(plain: string): string
  decrypt(stored: string): string
}

export interface PhoneKeys {
  owner: string
  read: string
  key: string
}

export const NO_KEYCHAIN =
  'Немає системного сховища ключів Windows — без нього Vault не зберігатиме ключі телефона.'

export const FOREIGN_MACHINE =
  'Ключі телефона зашифровано на іншому комп’ютері — вставте код налаштування знову.'

export class PhoneKeyring {
  constructor(
    private readonly store: SecretStore,
    private readonly cipher: Cipher
  ) {}

  private read(name: string): string | null {
    const stored = this.store.secret(name)
    if (!stored) return null
    try {
      return this.cipher.decrypt(stored) || null
    } catch {
      return null
    }
  }

  /** Only encrypted: SecretBox falls back to «plain:» without a keychain — refused here. */
  private write(name: string, value: string | null): void {
    if (value === null) return this.store.setSecret(name, null)
    const stored = this.cipher.encrypt(value)
    if (!stored.startsWith('enc:')) throw new UserError(NO_KEYCHAIN)
    this.store.setSecret(name, stored)
  }

  /** Throws when secrets can't be encrypted here (checked before anything is sent or saved). */
  assertKeychain(): void {
    if (!this.cipher.encrypt('check').startsWith('enc:')) throw new UserError(NO_KEYCHAIN)
  }

  hasOwner(): boolean {
    return this.store.secret(OWNER) !== null
  }

  /** Saved but unreadable here (copied from another computer or user). */
  unreadable(): boolean {
    return this.hasOwner() && this.read(OWNER) === null
  }

  /** Every key, or null when one is missing or unreadable. */
  get(): PhoneKeys | null {
    const owner = this.read(OWNER)
    const read = this.read(READ)
    const key = this.read(KEY)
    return owner && read && key ? { owner, read, key } : null
  }

  setOwner(owner: string): void {
    this.write(OWNER, owner)
  }

  /** New read token and data key: the paired phone stops reading and can't decrypt anything new. */
  rotate(): void {
    this.write(READ, randomToken())
    this.write(KEY, newDataKey())
  }

  /** The read token and the data key, made once when missing. */
  ensure(): void {
    if (!this.read(READ) || !this.read(KEY)) this.rotate()
  }

  /** The keys of publishing (owner, read token, data key); the Cloudflare token and a pending owner key stay. */
  clearPublishing(): void {
    for (const k of [OWNER, READ, KEY]) this.store.setSecret(k, null)
  }

  /** Every key of «Телефон», the Cloudflare token included. */
  clear(): void {
    for (const k of [OWNER, READ, KEY, CF_TOKEN, NEXT_OWNER]) this.store.setSecret(k, null)
  }

  /** Saved and readable here: a token from another computer or user counts as none (the card asks again). */
  hasCloudToken(): boolean {
    return this.read(CF_TOKEN) !== null
  }

  cloudToken(): string | null {
    return this.read(CF_TOKEN)
  }

  setCloudToken(token: string | null): void {
    this.write(CF_TOKEN, token)
  }

  /** The owner key for the Worker being deployed: made once and kept, so a retry uploads the same one. */
  nextOwner(): string {
    const saved = this.read(NEXT_OWNER)
    if (saved) return saved
    const owner = randomToken()
    this.write(NEXT_OWNER, owner)
    return owner
  }

  clearNextOwner(): void {
    this.store.setSecret(NEXT_OWNER, null)
  }
}
