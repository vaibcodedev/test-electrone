/**
 * Sealing the phone's items and Vault's answers: the inbox key follows the data key, and an item opens only with its
 * key, under its own id and as what it is (an item is never taken for an answer); any damage is a PhoneCryptoError.
 */
import { describe, expect, it } from 'vitest'
import { newDataKey, PhoneCryptoError } from '@shared/domain/phone/crypto'
import { fromBase64Url, toBase64Url } from '@shared/domain/phone/encoding'
import {
  deriveInboxKey,
  importInboxKey,
  openInboxItem,
  openInboxResult,
  sealInboxItem,
  sealInboxResult
} from '@shared/domain/phone/inbox-crypto'

const ID = 'AAAAAAAAAAAAAAAAAAAAAA'
const OTHER = 'BBBBBBBBBBBBBBBBBBBBBB'
const TEXT = '{"op":{"type":"idea.create","title":"Ідея"}}'

const refused = (p: Promise<unknown>): Promise<void> =>
  expect(p).rejects.toBeInstanceOf(PhoneCryptoError)

describe('the inbox key', () => {
  it('is the same for one data key, another for a new one, and never the data key itself', async () => {
    const data = newDataKey()
    const key = await deriveInboxKey(data)
    expect(await deriveInboxKey(data)).toBe(key)
    expect(await deriveInboxKey(newDataKey())).not.toBe(key)
    expect(key).not.toBe(data)
    expect(fromBase64Url(key)).toHaveLength(32)
  })

  it('a key of the wrong length is refused', async () => {
    await refused(deriveInboxKey(toBase64Url(new Uint8Array(16))))
    await expect(importInboxKey(toBase64Url(new Uint8Array(31)))).rejects.toBeInstanceOf(
      PhoneCryptoError
    )
  })
})

describe('items and answers', () => {
  it('round-trip with the key as text or as the phone’s non-extractable key; each seal is new', async () => {
    const key = await deriveInboxKey(newDataKey())
    const kept = await importInboxKey(key)
    expect(kept.extractable).toBe(false)
    const a = await sealInboxItem(ID, TEXT, kept)
    const b = await sealInboxItem(ID, TEXT, key)
    expect(a).not.toBe(b)
    expect(await openInboxItem(ID, a, key)).toBe(TEXT)
    expect(await openInboxItem(ID, b, kept)).toBe(TEXT)
    expect(a).not.toContain('Ідея')
    const answer = await sealInboxResult(ID, '{"state":"applied"}', key)
    expect(await openInboxResult(ID, answer, kept)).toBe('{"state":"applied"}')
  })

  it('another key, another id, or an item passed off as an answer never opens', async () => {
    const key = await deriveInboxKey(newDataKey())
    const item = await sealInboxItem(ID, TEXT, key)
    await refused(openInboxItem(ID, item, await deriveInboxKey(newDataKey())))
    await refused(openInboxItem(OTHER, item, key))
    await refused(openInboxResult(ID, item, key))
    const answer = await sealInboxResult(ID, '{}', key)
    await refused(openInboxItem(ID, answer, key))
    await refused(openInboxResult(OTHER, answer, key))
  })

  it('a changed byte, a cut-off, an empty or a non-base64 item never opens', async () => {
    const key = await deriveInboxKey(newDataKey())
    const bytes = fromBase64Url(await sealInboxItem(ID, TEXT, key))
    for (const at of [0, 12, bytes.length - 1]) {
      const changed = bytes.slice()
      changed[at] ^= 1
      await refused(openInboxItem(ID, toBase64Url(changed), key))
    }
    await refused(openInboxItem(ID, toBase64Url(bytes.slice(0, -1)), key))
    await refused(openInboxItem(ID, toBase64Url(bytes.slice(0, 28)), key))
    await refused(openInboxItem(ID, '', key))
    await refused(openInboxItem(ID, 'not base64!', key))
  })
})
