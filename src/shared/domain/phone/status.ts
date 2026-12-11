/** «Налаштування › Телефон»: what the card sends and what it shows. Never a token or a key — only the pairing code, on request. */
import { z } from 'zod'
import type { PhoneCloudStatus } from './cloud'
import { PHONE_SECTIONS, type PhoneSection } from './snapshot'

export const phoneEnabledSchema = z.object({ enabled: z.boolean() })
export type PhoneEnabledInput = z.input<typeof phoneEnabledSchema>

export const phoneSectionsSchema = z.object({
  sections: z.array(z.enum(PHONE_SECTIONS)).max(PHONE_SECTIONS.length)
})
export type PhoneSectionsInput = z.input<typeof phoneSectionsSchema>

/** «Забути»: `force` — forget even though the cloud copy could not be wiped (it stays readable by the old code). */
export const phoneForgetSchema = z
  .object({ force: z.boolean().default(false) })
  .default({ force: false })
export type PhoneForgetInput = z.input<typeof phoneForgetSchema>

/**
 * - `off` — not publishing (not set up, switched off, or not available here);
 * - `idle` — on, nothing to do now;
 * - `publishing` — a snapshot is on its way;
 * - `error` — the last attempt failed (`error` says why and what to do).
 */
export type PhoneState = 'off' | 'idle' | 'publishing' | 'error'

export interface PhoneStatus {
  /** false — not in this copy («Тестовий режим»); `unavailable` says why. */
  available: boolean
  unavailable: string | null
  /** Connected to a storage (the address and the owner key are saved). */
  configured: boolean
  /** The Worker's address (origin). */
  url: string | null
  enabled: boolean
  sections: PhoneSection[]
  state: PhoneState
  error: string | null
  /** Another copy of Vault publishes to this address: «Перейняти» takes it over. */
  conflict: boolean
  lastPublishedAt: number | null
  /** Size of the last published snapshot, characters of ciphertext. */
  lastSize: number | null
  /** Changes since the last publish are waiting for the next one. */
  pending: boolean
  /**
   * «Від’єднати» / a change of address could not reach the Worker: the old copy is still there, Vault wipes it as soon
   * as it can (publishing on or off).
   */
  wipePending: boolean
  /** The storage on the person's Cloudflare as Vault set it up (cloud.ts). */
  cloud: PhoneCloudStatus
  /** Adding from the phone. */
  inbox: PhoneInboxStatus
}

/** What came from the phone (all time, this database). */
export interface PhoneInboxStatus {
  /** The storage takes additions: true / false — learnt at the last check; null — not asked yet. */
  supported: boolean | null
  applied: number
  rejected: number
  /** When the last record from the phone was added (ms); null — never. */
  lastAt: number | null
}

/** The pairing code for the phone: QR or text. Shown only on request, never stored by the renderer. */
export interface PhonePairing {
  code: string
}
