/**
 * Bytes ↔ text for the phone protocol: base64url without padding (tokens, keys, ciphertext) and UTF-8. Only btoa / atob
 * and TextEncoder — the same in Node (Vault's main, the Worker, tests) and in Safari (the phone).
 */

export type Bytes = Uint8Array<ArrayBuffer>

const STEP = 0x8000

export function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += STEP)
    bin += String.fromCharCode(...bytes.subarray(i, i + STEP))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Throws on anything that is not base64url: a damaged code or chunk must never decode to something else. */
export function fromBase64Url(text: string): Bytes {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) throw new Error('not base64url')
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export const utf8 = (text: string): Bytes => new TextEncoder().encode(text)

export const fromUtf8 = (bytes: Uint8Array): string =>
  new TextDecoder('utf-8', { fatal: true }).decode(bytes)

export function randomBytes(n: number): Bytes {
  const out = new Uint8Array(n)
  crypto.getRandomValues(out)
  return out
}

/** 32 random bytes as base64url (43 characters): tokens and keys. */
export const randomToken = (): string => toBase64Url(randomBytes(32))
