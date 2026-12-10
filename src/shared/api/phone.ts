/** Settings → Телефон: an encrypted copy of chosen sections on the person's own Cloudflare Worker, read by the phone. */

import type {
  PhoneCloudResult,
  PhoneCloudSetupInput,
  PhoneCloudTokenInput
} from '../domain/phone/cloud'
import type {
  PhoneEnabledInput,
  PhoneForgetInput,
  PhonePairing,
  PhoneSectionsInput,
  PhoneStatus
} from '../domain/phone/status'

export interface PhoneApi {
  status(): Promise<PhoneStatus>
  /**
   * «Налаштувати»: with a Cloudflare API token (or the saved one), Vault creates the D1 database, uploads the Worker
   * with the phone app, connects and turns publishing on. Continues a setup that stopped half-way. The token sees
   * several accounts and none was chosen — `accounts` comes back and nothing is done yet.
   */
  setupCloud(input?: PhoneCloudSetupInput): Promise<PhoneCloudResult>
  /** «Оновити сховище»: the Worker and the phone app shipped with this Vault; keys and data stay. */
  updateCloud(input?: PhoneCloudTokenInput): Promise<PhoneStatus>
  /** «Видалити сховище»: deletes the Worker and the database Vault created, then forgets the storage. */
  removeCloud(input?: PhoneCloudTokenInput): Promise<PhoneStatus>
  /**
   * Forgets the Cloudflare token and — unless Vault publishes to it — the record of the storage it created (left in
   * Cloudflare, to delete in its dashboard). No request is made.
   */
  forgetCloud(): Promise<PhoneStatus>
  setEnabled(input: PhoneEnabledInput): Promise<PhoneStatus>
  setSections(input: PhoneSectionsInput): Promise<PhoneStatus>
  /** Publishes now, even when nothing changed. */
  publishNow(): Promise<PhoneStatus>
  /** «Перейняти»: this copy becomes the one that publishes to the address (the other one's phone stops reading). */
  takeover(): Promise<PhoneStatus>
  /** The pairing code (QR / text) — the only secret that reaches the renderer, and only on this request. */
  pairing(): Promise<PhonePairing>
  /** Copies the pairing code in main; the clipboard is cleared after 60 s if it still holds it. */
  copyPairing(): Promise<void>
  /** «Від’єднати телефон»: wipes the copy in the cloud, makes new keys, stops publishing. */
  disconnect(): Promise<PhoneStatus>
  /**
   * Forgets the address and every key. The cloud copy is wiped first; when that fails nothing is forgotten (the owner
   * key is what can wipe it later) — unless `force`.
   */
  forget(input?: PhoneForgetInput): Promise<PhoneStatus>
}
