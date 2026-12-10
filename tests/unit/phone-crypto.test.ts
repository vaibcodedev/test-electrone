/**
 * «Телефон»: the snapshot encryption (WebCrypto AES-GCM over gzip, chunked) and the setup / pairing codes — the
 * contract the phone app relies on.
 */
import { describe, expect, it } from 'vitest'
import {
  newDataKey,
  openSnapshot,
  PhoneCryptoError,
  sealSnapshot
} from '@shared/domain/phone/crypto'
import { fromBase64Url, randomToken, toBase64Url } from '@shared/domain/phone/encoding'
import {
  decodePairingCode,
  decodeSetupCode,
  encodePairingCode,
  encodeSetupCode,
  phoneOrigin
} from '@shared/domain/phone/pairing'
import { CHUNK_PLAIN_BYTES, CHUNK_TEXT_MAX } from '@shared/domain/phone/protocol'

/** Text that hardly compresses: random base64. */
const noise = (bytes: number): string => {
  const out = new Uint8Array(bytes)
  for (let i = 0; i < bytes; i += 65536) crypto.getRandomValues(out.subarray(i, i + 65536))
  return toBase64Url(out)
}

describe('snapshot encryption', () => {
  it('round-trips, and the ciphertext shows nothing of the text', async () => {
    const key = newDataKey()
    const json = JSON.stringify({ secret: 'Пароль від банку — ні, це нотатка', n: 42 })
    const sealed = await sealSnapshot(json, key)
    expect(sealed.chunks).toHaveLength(1)
    expect(sealed.chunks[0]).not.toContain('нотатка')
    expect(await openSnapshot(sealed.id, sealed.chunks, key)).toBe(json)
  })

  it('splits a big snapshot into chunks that fit a D1 row, in order', async () => {
    const key = newDataKey()
    const json = noise(Math.round(CHUNK_PLAIN_BYTES * 1.2))
    const sealed = await sealSnapshot(json, key)
    expect(sealed.chunks.length).toBe(2)
    for (const c of sealed.chunks) expect(c.length).toBeLessThanOrEqual(CHUNK_TEXT_MAX)
    expect(await openSnapshot(sealed.id, sealed.chunks, key)).toBe(json)
  })

  it('a wrong key, a changed byte, reordered, dropped or foreign chunks never decrypt', async () => {
    const key = newDataKey()
    const json = noise(Math.round(CHUNK_PLAIN_BYTES * 1.2))
    const a = await sealSnapshot(json, key)
    const b = await sealSnapshot(json, key)
    const fails = (p: Promise<string>): Promise<void> =>
      expect(p).rejects.toBeInstanceOf(PhoneCryptoError)
    await fails(openSnapshot(a.id, a.chunks, newDataKey()))
    const bytes = fromBase64Url(a.chunks[0])
    bytes[40] ^= 1
    await fails(openSnapshot(a.id, [toBase64Url(bytes), a.chunks[1]], key))
    await fails(openSnapshot(a.id, [a.chunks[1], a.chunks[0]], key))
    await fails(openSnapshot(a.id, [a.chunks[0]], key))
    // The same position of another snapshot: the server can't mix them.
    await fails(openSnapshot(a.id, [a.chunks[0], b.chunks[1]], key))
    await fails(openSnapshot(b.id, a.chunks, key))
    await fails(openSnapshot(a.id, ['not base64!'], key))
  })
})

describe('setup and pairing codes', () => {
  const url = 'https://vault-phone.someone.workers.dev'

  it('round-trip, whitespace and line breaks of a pasted code are ignored', () => {
    const owner = randomToken()
    const setup = encodeSetupCode({ v: 1, url, owner })
    expect(decodeSetupCode(`  ${setup.slice(0, 20)}\n${setup.slice(20)} `)).toEqual({
      v: 1,
      url,
      owner
    })
    const pairing = {
      v: 1 as const,
      url,
      read: randomToken(),
      key: randomToken(),
      caps: ['read' as const]
    }
    expect(decodePairingCode(encodePairingCode(pairing))).toEqual(pairing)
  })

  it('the setup script builds the same setup code (Buffer base64url of the JSON)', () => {
    const owner = randomToken()
    const code = `VAULT-SETUP-1.${Buffer.from(JSON.stringify({ v: 1, url, owner })).toString('base64url')}`
    expect(decodeSetupCode(code)).toEqual({ v: 1, url, owner })
  })

  it('one code is never taken for the other, and damaged codes are refused', () => {
    const owner = randomToken()
    const setup = encodeSetupCode({ v: 1, url, owner })
    expect(decodePairingCode(setup)).toBeNull()
    expect(decodeSetupCode(setup.slice(0, -3))).toBeNull()
    expect(decodeSetupCode('VAULT-SETUP-1.e30')).toBeNull()
    expect(decodeSetupCode('hello')).toBeNull()
  })

  it('the address: https origin only (http just for localhost)', () => {
    expect(phoneOrigin('https://a.workers.dev/')).toBe('https://a.workers.dev')
    expect(phoneOrigin('http://localhost:8787')).toBe('http://localhost:8787')
    expect(phoneOrigin('http://a.workers.dev')).toBeNull()
    expect(phoneOrigin('https://a.workers.dev/path')).toBeNull()
    expect(phoneOrigin('https://user:pw@a.workers.dev')).toBeNull()
    expect(phoneOrigin('https://a.workers.dev/?x=1')).toBeNull()
    expect(phoneOrigin('javascript:alert(1)')).toBeNull()
    expect(
      decodeSetupCode(encodeSetupCode({ v: 1, url: 'http://evil.example', owner: randomToken() }))
    ).toBeNull()
  })
})
