/** How a credential is stored: JSON fields, encrypted secrets. */

import {
  CREDENTIAL_KINDS,
  type CredentialKind,
  type CredentialPair,
  type CredentialSecretField
} from '@shared/domain/credentials'

/** Decrypted extra secrets of one credential: 2FA, SSH key… and the values of the secret «Інше» pairs by name. */
export type StoredSecrets = Partial<Record<CredentialSecretField, string>> & {
  pairs?: Record<string, string>
}

/** `fields` JSON as stored: the kind's non-secret fields + `$secrets` — names of the stored extra secrets. */
export type StoredFields = Record<string, unknown> & { $secrets?: string[] }

export const isKind = (k: string): k is CredentialKind =>
  (CREDENTIAL_KINDS as readonly string[]).includes(k)

export function readJson(text: string): StoredFields {
  try {
    const v: unknown = JSON.parse(text || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as StoredFields) : {}
  } catch {
    return {}
  }
}

export function readPairs(raw: unknown): CredentialPair[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
    .map((p) => ({
      name: String(p.name ?? ''),
      value: p.secret ? '' : String(p.value ?? ''),
      secret: !!p.secret,
      hasValue: !!p.hasValue
    }))
}

/** Older callers (scripts, an old renderer) send no kind: the first version only had accounts. */
export const withKind = (v: unknown, kind: string): unknown =>
  v && typeof v === 'object' && !('kind' in v) ? { ...v, kind } : v

/** Days before a term (API key «діє до», domain «продовжити до») the calendar reminds; 0 — the day itself. */
export const TERM_REMINDERS = [14, 3, 0] as const
