/**
 * End-to-end encryption of a snapshot with WebCrypto (Node's global `crypto` in Vault and the Worker, Safari on the
 * phone): JSON → UTF-8 → gzip (CompressionStream) → chunks of CHUNK_PLAIN_BYTES → AES-256-GCM each.
 *
 * A chunk is base64url(IV ‖ ciphertext ‖ tag) with a fresh random 12-byte IV and the additional data
 * «vault-phone/<protocol>/<snapshot id>/<index>/<count>»: the server can't reorder, drop, mix or re-label chunks of
 * different snapshots without the phone noticing (decryption fails). It can only hand an older whole snapshot back —
 * the decrypted snapshot carries `createdAt`, the phone shows it and keeps the newest it has seen.
 */
import { fromBase64Url, fromUtf8, randomBytes, toBase64Url, utf8, type Bytes } from './encoding'
import { CHUNK_PLAIN_BYTES, MAX_CHUNKS, PHONE_PROTOCOL } from './protocol'

const IV_BYTES = 12

export class PhoneCryptoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PhoneCryptoError'
  }
}

/** A new data key: 32 random bytes, base64url. */
export const newDataKey = (): string => toBase64Url(randomBytes(32))

/** A new snapshot id: 16 random bytes, base64url (22 characters). */
export const newSnapshotId = (): string => toBase64Url(randomBytes(16))

/** SHA-256 of a text, base64url: how the Worker keeps the read token and compares the owner key. */
export async function sha256(text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(text))))
}

async function importKey(key: string, usages: ('encrypt' | 'decrypt')[]): Promise<CryptoKey> {
  const raw = fromBase64Url(key)
  if (raw.length !== 32) throw new PhoneCryptoError('bad key')
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, usages)
}

/** The data key for reading only, non-extractable: what the phone keeps instead of the text of the key. */
export const importDataKey = (key: string): Promise<CryptoKey> => importKey(key, ['decrypt'])

async function pipe(bytes: Bytes, stream: CompressionStream | DecompressionStream): Promise<Bytes> {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

const aad = (id: string, index: number, count: number): Bytes =>
  utf8(`vault-phone/${PHONE_PROTOCOL}/${id}/${index}/${count}`)

export interface SealedSnapshot {
  id: string
  chunks: string[]
}

/** Encrypts the snapshot's JSON. More than MAX_CHUNKS chunks — refused (PhoneCryptoError). */
export async function sealSnapshot(
  json: string,
  key: string,
  id: string = newSnapshotId()
): Promise<SealedSnapshot> {
  const packed = await pipe(utf8(json), new CompressionStream('gzip'))
  const count = Math.max(1, Math.ceil(packed.length / CHUNK_PLAIN_BYTES))
  if (count > MAX_CHUNKS) throw new PhoneCryptoError('snapshot too large')
  const k = await importKey(key, ['encrypt'])
  const chunks: string[] = []
  for (let i = 0; i < count; i++) {
    const iv = randomBytes(IV_BYTES)
    const part = packed.slice(i * CHUNK_PLAIN_BYTES, (i + 1) * CHUNK_PLAIN_BYTES)
    const sealed = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: aad(id, i, count) },
        k,
        part
      )
    )
    const joined = new Uint8Array(IV_BYTES + sealed.length)
    joined.set(iv)
    joined.set(sealed, IV_BYTES)
    chunks.push(toBase64Url(joined))
  }
  return { id, chunks }
}

/** Decrypts the chunks of snapshot `id` back to its JSON; a wrong key or any tampering — PhoneCryptoError. */
export async function openSnapshot(
  id: string,
  chunks: string[],
  key: string | CryptoKey
): Promise<string> {
  if (chunks.length < 1 || chunks.length > MAX_CHUNKS) throw new PhoneCryptoError('bad chunks')
  const k = typeof key === 'string' ? await importDataKey(key) : key
  const parts: Bytes[] = []
  for (let i = 0; i < chunks.length; i++) {
    let bytes: Bytes
    try {
      bytes = fromBase64Url(chunks[i])
    } catch {
      throw new PhoneCryptoError('bad chunk')
    }
    if (bytes.length <= IV_BYTES + 16) throw new PhoneCryptoError('bad chunk')
    try {
      const plain = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: bytes.slice(0, IV_BYTES),
          additionalData: aad(id, i, chunks.length)
        },
        k,
        bytes.slice(IV_BYTES)
      )
      parts.push(new Uint8Array(plain))
    } catch {
      throw new PhoneCryptoError('cannot decrypt')
    }
  }
  const packed = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    packed.set(p, at)
    at += p.length
  }
  try {
    return fromUtf8(await pipe(packed, new DecompressionStream('gzip')))
  } catch {
    throw new PhoneCryptoError('cannot unpack')
  }
}
