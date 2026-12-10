/** Settings → Телефон: an encrypted copy of chosen sections on the person's own Cloudflare Worker, read by the phone. */

import type {
  PhoneEnabledInput,
  PhoneForgetInput,
  PhonePairing,
  PhoneSectionsInput,
  PhoneSetupInput,
  PhoneStatus
} from '../domain/phone/status'

export interface PhoneApi {
  status(): Promise<PhoneStatus>
  /**
   * Saves the setup code from `npm run phone:setup` (checked with the Worker first), makes new keys and turns
   * publishing on. Another copy of Vault publishes there already — saved anyway, `conflict` in the status.
   */
  connect(input: PhoneSetupInput): Promise<PhoneStatus>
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
