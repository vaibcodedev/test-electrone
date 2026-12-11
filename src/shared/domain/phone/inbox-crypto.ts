/**
 * Sealing what the phone adds (and Vault's answers to it) with AES-256-GCM, WebCrypto only (Vault, the Worker's
 * tests, Safari).
 *
 * The inbox key is HKDF-SHA-256 of the data key: Vault derives it and puts it inside the encrypted snapshot, so a phone
 * paired before stage 2 (it keeps the data key only as a non-extractable decrypting key) gets it with the next
 * snapshot — no new pairing code. «Від’єднати» makes a new data key and so a new inbox key. The Worker never sees it.
 *
 * Each item is base64url(IV ‖ ciphertext ‖ tag) with a fresh 12-byte IV and the additional data
 * «vault-phone-inbox/<protocol>/<item|result>/<id>»: an item can't be passed off under another id, and an answer of
 * Vault can't be passed off as an item or as the answer to another one.
 */
import { fromBase64Url, fromUtf8, randomBytes, toBase64Url, utf8, type Bytes } from './encoding'
import { PhoneCryptoError } from './crypto'
import { PHONE_PROTOCOL } from './protocol'

const IV_BYTES = 12
const INFO = utf8(`vault-phone/inbox/${PHONE_PROTOCOL}`)

/** The inbox key (base64url, 32 bytes) derived from the data key. */
export async function deriveInboxKey(dataKey: string): Promise<string> {
  const raw = fromBase64Url(dataKey)
  if (raw.length !== 32) throw new PhoneCryptoError('bad key')
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: INFO },
    base,
    256
  )
  return toBase64Url(new Uint8Array(bits))
}

/** The inbox key from the snapshot as a non-extractable CryptoKey: what the phone keeps. */
export async function importInboxKey(key: string): Promise<CryptoKey> {
  const raw = fromBase64Url(key)
  if (raw.length !== 32) throw new PhoneCryptoError('bad key')
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

type Part = 'item' | 'result'

const aad = (part: Part, id: string): Bytes =>
  utf8(`vault-phone-inbox/${PHONE_PROTOCOL}/${part}/${id}`)

const asKey = (key: string | CryptoKey): Promise<CryptoKey> =>
  typeof key === 'string' ? importInboxKey(key) : Promise.resolve(key)

async function seal(
  part: Part,
  id: string,
  text: string,
  key: string | CryptoKey
): Promise<string> {
  const iv = randomBytes(IV_BYTES)
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad(part, id) },
      await asKey(key),
      utf8(text)
    )
  )
  const joined = new Uint8Array(IV_BYTES + sealed.length)
  joined.set(iv)
  joined.set(sealed, IV_BYTES)
  return toBase64Url(joined)
}

async function open(
  part: Part,
  id: string,
  data: string,
  key: string | CryptoKey
): Promise<string> {
  let bytes: Bytes
  try {
    bytes = fromBase64Url(data)
  } catch {
    throw new PhoneCryptoError('bad item')
  }
  if (bytes.length <= IV_BYTES + 16) throw new PhoneCryptoError('bad item')
  let plain: ArrayBuffer
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, IV_BYTES), additionalData: aad(part, id) },
      await asKey(key),
      bytes.slice(IV_BYTES)
    )
  } catch {
    throw new PhoneCryptoError('cannot decrypt')
  }
  try {
    return fromUtf8(new Uint8Array(plain))
  } catch {
    throw new PhoneCryptoError('not text')
  }
}

/** The phone seals an item (the JSON of an InboxItem) under its id. */
export const sealInboxItem = (id: string, json: string, key: string | CryptoKey): Promise<string> =>
  seal('item', id, json, key)

/** Vault opens an item; a wrong key, another id or any tampering — PhoneCryptoError. */
export const openInboxItem = (id: string, data: string, key: string | CryptoKey): Promise<string> =>
  open('item', id, data, key)

/** Vault seals its answer to item `id`. */
export const sealInboxResult = (
  id: string,
  json: string,
  key: string | CryptoKey
): Promise<string> => seal('result', id, json, key)

/** The phone opens Vault's answer to item `id`. */
export const openInboxResult = (
  id: string,
  data: string,
  key: string | CryptoKey
): Promise<string> => open('result', id, data, key)
