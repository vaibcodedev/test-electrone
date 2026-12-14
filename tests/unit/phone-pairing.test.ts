/** The pairing code the phone scans or pastes: anything but a whole code of this protocol is no code at all. */
import { describe, expect, it } from 'vitest'
import { randomToken, toBase64Url, utf8 } from '@shared/domain/phone/encoding'
import { decodePairingCode, encodePairingCode, PAIRING_PREFIX } from '@shared/domain/phone/pairing'

const good = {
  v: 1 as const,
  url: 'https://vault-phone.someone.workers.dev',
  read: randomToken(),
  key: randomToken(),
  caps: ['read' as const]
}
const code = (payload: unknown, prefix = PAIRING_PREFIX): string =>
  `${prefix}.${toBase64Url(utf8(JSON.stringify(payload)))}`

describe('the pairing code', () => {
  it('the code Vault shows is read back whole', () => {
    expect(decodePairingCode(encodePairingCode(good))).toEqual(good)
    expect(decodePairingCode(code(good))).toEqual(good)
  })

  it.each([
    ['another protocol', { ...good, v: 2 }],
    ['a capability this app does not know', { ...good, caps: ['read', 'write'] }],
    ['no capability', { ...good, caps: [] }],
    ['a short read token', { ...good, read: 'abc' }],
    ['a token with spaces', { ...good, key: `${good.key.slice(0, 10)} ${good.key.slice(11)}` }],
    ['no key', { v: 1, url: good.url, read: good.read, caps: ['read'] }],
    ['an address with a path', { ...good, url: `${good.url}/api` }],
    ['an http address', { ...good, url: 'http://vault-phone.someone.workers.dev' }],
    ['a javascript: address', { ...good, url: 'javascript:alert(1)' }],
    ['null', null],
    ['an array', [good]],
    ['a string', 'VAULT']
  ])('%s is refused', (_, payload) => {
    expect(decodePairingCode(code(payload))).toBeNull()
  })

  it('another prefix, garbage after the prefix, or a code too long is refused', () => {
    expect(decodePairingCode(code(good, 'VAULT-PHONE-2'))).toBeNull()
    expect(decodePairingCode(code(good, 'vault-phone-1'))).toBeNull()
    expect(decodePairingCode(code(good, 'VAULT-EXT-1'))).toBeNull()
    expect(decodePairingCode(`${PAIRING_PREFIX}.`)).toBeNull()
    expect(decodePairingCode(`${PAIRING_PREFIX}.%%%`)).toBeNull()
    expect(decodePairingCode(`${PAIRING_PREFIX}.${toBase64Url(utf8('not json'))}`)).toBeNull()
    expect(decodePairingCode(code({ ...good, pad: 'x'.repeat(2000) }))).toBeNull()
    expect(decodePairingCode('')).toBeNull()
  })
})
