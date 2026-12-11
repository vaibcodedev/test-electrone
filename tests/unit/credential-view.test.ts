/** «Доступи» card: the kind line, the main line's named copy, the primary action and the section search. */
import { describe, expect, it } from 'vitest'
import type { Credential } from '@shared/domain/credentials'
import {
  credentialKindLine,
  lineCopy,
  matchesCredential,
  primaryOf
} from '@/domains/crm/model/credential-view'

const base: Credential = {
  id: 'c1',
  projectId: 'p1',
  clientId: null,
  kind: 'server',
  label: 'Прод VPS',
  url: '',
  login: 'deploy',
  hasSecret: true,
  notes: '',
  fields: { host: '203.0.113.10', port: 22, provider: 'Hetzner' },
  secretsSet: [],
  subscriptionId: null,
  payment: null,
  createdAt: 0,
  updatedAt: 0
}
const make = (patch: Partial<Credential>): Credential => ({ ...base, ...patch })

describe('credentialKindLine', () => {
  it('the kind and what tells two of a kind apart', () => {
    expect(credentialKindLine(base)).toBe('Сервер · Hetzner')
    expect(
      credentialKindLine(
        make({ kind: 'database', fields: { host: 'db', engine: 'mysql', ssl: true } })
      )
    ).toBe('База даних · MySQL · SSL')
  })

  it('an account names its site (the login is the main line); FTP leaves the protocol to the line', () => {
    expect(
      credentialKindLine(make({ kind: 'account', url: 'https://shop.example.com/admin' }))
    ).toBe('Обліковий запис · shop.example.com')
    expect(credentialKindLine(make({ kind: 'ftp', fields: { host: 'f', protocol: 'ftps' } }))).toBe(
      'FTP / SFTP'
    )
  })
})

describe('lineCopy', () => {
  it('names what it copies', () => {
    expect(lineCopy(base)).toEqual({
      value: 'deploy@203.0.113.10:22',
      label: 'Скопіювати адресу',
      done: 'Адресу скопійовано'
    })
    expect(lineCopy(make({ kind: 'account', url: 'https://a.example.com' }))?.label).toBe(
      'Скопіювати логін'
    )
  })

  it('none where the line is not a value to paste or the primary action copies it', () => {
    expect(lineCopy(make({ kind: 'apiKey', fields: { service: 'Stripe' } }))).toBeNull()
    expect(lineCopy(make({ kind: 'database', fields: { host: 'db' } }))).toBeNull()
  })

  it('never a secret pair of «Інше»', () => {
    const other = make({
      kind: 'other',
      fields: { pairs: [{ name: 'Токен', value: '', secret: true, hasValue: true }] }
    })
    expect(lineCopy(other)).toBeNull()
  })
})

describe('primaryOf', () => {
  it('one action by kind', () => {
    expect(primaryOf(base)).toBe('terminal')
    expect(primaryOf(make({ kind: 'database', fields: { host: 'db' } }))).toBe('connection')
    expect(primaryOf(make({ kind: 'apiKey', fields: {} }))).toBe('copyKey')
    expect(primaryOf(make({ kind: 'account', url: 'https://x.example.com' }))).toBe('open')
    expect(primaryOf(make({ kind: 'mail', fields: { host: 'm' } }))).toBe('copyPassword')
  })

  it('nothing when there is nothing to do', () => {
    expect(primaryOf(make({ kind: 'other', hasSecret: false, fields: {} }))).toBeNull()
    expect(primaryOf(make({ kind: 'apiKey', hasSecret: false, fields: {} }))).toBeNull()
  })
})

describe('matchesCredential', () => {
  it('finds by name, kind, host and login, every word', () => {
    expect(matchesCredential(base, 'прод')).toBe(true)
    expect(matchesCredential(base, 'сервер hetzner')).toBe(true)
    expect(matchesCredential(base, '203.0.113')).toBe(true)
    expect(matchesCredential(base, 'DEPLOY')).toBe(true)
    expect(matchesCredential(base, 'база')).toBe(false)
  })

  it('an empty query matches everything', () => {
    expect(matchesCredential(base, '  ')).toBe(true)
  })
})
