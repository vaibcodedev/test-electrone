/**
 * PhoneService end to end over the real Worker handler and a fake D1: the setup code, publishing (and not publishing
 * an unchanged base), what the phone reads with the pairing code, «Від’єднати», two copies of Vault on one address,
 * «Тестовий режим», no keychain, offline — and no key ever in the status or the log.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PhoneReader } from '@shared/domain/phone/client'
import { decodePairingCode, encodeSetupCode } from '@shared/domain/phone/pairing'
import { randomToken } from '@shared/domain/phone/encoding'
import type { PhoneStatus } from '@shared/domain/phone/status'
import type { PhoneConfig } from '@main/core/config-shape'
import type { PhoneSources } from '@main/services/phone/sources'
import { fakeCloud, ORIGIN, type FakeCloud } from './support/phone'

const logged: unknown[][] = []
vi.mock('@main/core/logger', () => ({
  log: {
    info: (...a: unknown[]) => void logged.push(a),
    warn: (...a: unknown[]) => void logged.push(a),
    error: (...a: unknown[]) => void logged.push(a)
  }
}))

const { PhoneService, UNAVAILABLE_IN_SANDBOX } = await import('@main/services/phone')
const { NO_PHONE, phoneConfigSchema } = await import('@main/core/config-shape')
const { NO_KEYCHAIN } = await import('@main/services/phone/keys')
const { BAD_CODE, FORGET_NOT_WIPED, OLD_NOT_WIPED } = await import('@main/services/phone/setup')
const { RETRY_MS } = await import('@main/services/phone/scheduler')
const { BAD_OWNER, CONFLICT, OFFLINE } = await import('@main/services/phone/errors')

class MemoryStore {
  phone: PhoneConfig = structuredClone(NO_PHONE)
  readonly secrets = new Map<string, string>()
  updatePhone(patch: Partial<PhoneConfig>): PhoneConfig {
    this.phone = phoneConfigSchema.parse({ ...this.phone, ...patch })
    return this.phone
  }
  secret(key: string): string | null {
    return this.secrets.get(key) ?? null
  }
  setSecret(key: string, value: string | null): void {
    if (value) this.secrets.set(key, value)
    else this.secrets.delete(key)
  }
}

const keychain = {
  encrypt: (p: string): string => `enc:${Buffer.from(p).toString('base64')}`,
  decrypt: (s: string): string => Buffer.from(s.slice(4), 'base64').toString()
}

/** Notes only (the sections are narrowed to them in every test). */
function notes(titles: () => string[], reads?: { n: number }): PhoneSources {
  const list = async (): Promise<never[]> =>
    (reads && reads.n++, titles()).map((title, i) => ({
      id: `n${i}`,
      updatedAt: 1,
      tags: [],
      title,
      body: '',
      folder: ''
    })) as never[]
  return { notes: { list } } as unknown as PhoneSources
}

interface Setup {
  cloud: FakeCloud
  store: MemoryStore
  phone: InstanceType<typeof PhoneService>
  statuses: PhoneStatus[]
  titles: string[]
  code: string
}

interface SetupOptions {
  cloud?: FakeCloud
  mode?: 'live' | 'off'
  cipher?: typeof keychain
  fetch?: FakeCloud['fetch']
  deps?: Partial<ConstructorParameters<typeof PhoneService>[0]>
  reads?: { n: number }
}

function setup(opts: SetupOptions = {}): Setup {
  const cloud = opts.cloud ?? fakeCloud()
  const store = new MemoryStore()
  store.phone = { ...store.phone, sections: ['notes'] }
  const statuses: PhoneStatus[] = []
  const titles = ['Перша нотатка']
  const phone = new PhoneService({
    store,
    cipher: opts.cipher ?? keychain,
    fetch: opts.fetch ?? cloud.fetch,
    mode: opts.mode ?? 'live',
    sources: () => notes(() => titles, opts.reads),
    appVersion: 'test',
    emit: (s) => statuses.push(s),
    ...opts.deps
  })
  const code = encodeSetupCode({ v: 1, url: ORIGIN, owner: cloud.owner })
  return { cloud, store, phone, statuses, titles, code }
}

async function phoneReads(phone: Setup['phone'], cloud: FakeCloud): Promise<string[] | null> {
  const pairing = decodePairingCode((await phone.pairing()).code)
  if (!pairing) throw new Error('bad pairing code')
  const loaded = await new PhoneReader(cloud.fetch, pairing).load()
  return loaded?.snapshot.sections.notes?.map((n) => n.title) ?? null
}

const commits = (cloud: FakeCloud): number => cloud.log.filter((l) => l.endsWith('/commit')).length

describe('PhoneService', () => {
  it('the setup code is checked by the Worker before anything is saved', async () => {
    const { phone, store, code } = setup()
    await expect(phone.connect({ code: 'VAULT-SETUP-1.xyz' })).rejects.toThrow(BAD_CODE)
    const wrong = encodeSetupCode({ v: 1, url: ORIGIN, owner: randomToken() })
    await expect(phone.connect({ code: wrong })).rejects.toThrow(BAD_OWNER)
    expect(store.phone.url).toBeNull()
    expect(store.secrets.size).toBe(0)
    expect((await phone.connect({ code })).configured).toBe(true)
  })

  it('publishes, and the phone reads it with the pairing code; an unchanged base is not sent again', async () => {
    const { phone, cloud, code, titles } = setup()
    const st = await phone.connect({ code })
    expect(st).toMatchObject({ configured: true, enabled: true, url: ORIGIN, conflict: false })
    await phone.publishNow()
    expect(await phoneReads(phone, cloud)).toEqual(['Перша нотатка'])
    const before = commits(cloud)
    phone.changed()
    await phone.flush(5000)
    expect(commits(cloud)).toBe(before)
    titles.push('Друга')
    phone.changed()
    await phone.flush(5000)
    expect(commits(cloud)).toBe(before + 1)
    expect(await phoneReads(phone, cloud)).toEqual(['Перша нотатка', 'Друга'])
    expect(phone.status()).toMatchObject({ state: 'idle', error: null, pending: false })
  })

  it('no key, token or owner key in the status, its events or the log', async () => {
    const { phone, cloud, code, statuses, store } = setup()
    await phone.connect({ code })
    await phone.publishNow()
    cloud.offline = true
    await phone.publishNow()
    const pairing = decodePairingCode((await phone.pairing()).code)
    const told = JSON.stringify([statuses, phone.status(), logged])
    for (const secret of [cloud.owner, pairing?.read, pairing?.key]) {
      expect(secret).toBeTruthy()
      expect(told).not.toContain(secret)
    }
    // Encrypted at rest (by the OS keychain in the app).
    for (const v of store.secrets.values()) expect(v.startsWith('enc:')).toBe(true)
  })

  it('«Від’єднати» wipes the cloud copy, gives new keys and stops publishing', async () => {
    const { phone, cloud, code } = setup()
    await phone.connect({ code })
    await phone.publishNow()
    const old = decodePairingCode((await phone.pairing()).code)
    if (!old) throw new Error('bad pairing code')
    const st = await phone.disconnect()
    expect(st).toMatchObject({ enabled: false, state: 'off', lastPublishedAt: null })
    expect(cloud.env.DB.count('snapshots')).toBe(0)
    await expect(new PhoneReader(cloud.fetch, old).current()).rejects.toMatchObject({ status: 401 })
    const fresh = decodePairingCode((await phone.pairing()).code)
    expect(fresh?.key).not.toBe(old.key)
    expect(fresh?.read).not.toBe(old.read)
    await phone.setEnabled({ enabled: true })
    await phone.publishNow()
    expect(await phoneReads(phone, cloud)).toEqual(['Перша нотатка'])
    await expect(new PhoneReader(cloud.fetch, old).current()).rejects.toMatchObject({ status: 401 })
  })

  it('two copies of Vault on one address: the second is told, takes over, the first stops', async () => {
    const installed = setup()
    await installed.phone.connect({ code: installed.code })
    await installed.phone.publishNow()
    const dev = setup({ cloud: installed.cloud })
    const st = await dev.phone.connect({ code: dev.code })
    expect(st).toMatchObject({ conflict: true, error: CONFLICT })
    expect(await phoneReads(installed.phone, installed.cloud)).toEqual(['Перша нотатка'])
    dev.titles[0] = 'З dev'
    await dev.phone.takeover()
    await dev.phone.publishNow()
    expect(await phoneReads(dev.phone, dev.cloud)).toEqual(['З dev'])
    await installed.phone.publishNow()
    expect(installed.phone.status()).toMatchObject({ conflict: true, error: CONFLICT })
    expect(await phoneReads(dev.phone, dev.cloud)).toEqual(['З dev'])
  })

  it('«Тестовий режим»: unavailable, nothing is sent', async () => {
    const { phone, cloud, code } = setup({ mode: 'off' })
    expect(phone.status()).toMatchObject({ available: false, unavailable: UNAVAILABLE_IN_SANDBOX })
    await expect(phone.connect({ code })).rejects.toThrow(UNAVAILABLE_IN_SANDBOX)
    phone.start()
    phone.changed()
    expect(cloud.log).toEqual([])
  })

  it('without the OS keychain no key is saved and nothing is sent', async () => {
    const plain = {
      encrypt: (p: string): string => `plain:${p}`,
      decrypt: (s: string): string => s
    }
    const { phone, store, cloud, code } = setup({ cipher: plain })
    await expect(phone.connect({ code })).rejects.toThrow(NO_KEYCHAIN)
    expect(store.secrets.size).toBe(0)
    expect(cloud.log).toEqual([])
  })

  it('offline: an error in words, the changes wait', async () => {
    const { phone, cloud, code } = setup()
    await phone.connect({ code })
    cloud.offline = true
    const st = await phone.publishNow()
    expect(st).toMatchObject({ state: 'error', error: OFFLINE, pending: true })
    cloud.offline = false
    expect(await phone.publishNow()).toMatchObject({ state: 'idle', pending: false })
  })
})

describe('PhoneService: wiping and forgetting', () => {
  afterEach(() => vi.useRealTimers())

  it('«Від’єднати» offline: the wipe stays pending and runs by itself with publishing off', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const { phone, cloud, code } = setup()
    await phone.connect({ code })
    await phone.publishNow()
    cloud.offline = true
    const st = await phone.disconnect()
    expect(st).toMatchObject({ enabled: false, wipePending: true })
    expect(cloud.env.DB.count('snapshots')).toBe(1)
    cloud.offline = false
    await vi.advanceTimersByTimeAsync(RETRY_MS + 1000)
    await vi.waitFor(() => expect(cloud.env.DB.count('snapshots')).toBe(0))
    expect(phone.status()).toMatchObject({ wipePending: false, enabled: false })
  })

  it("«Забути» keeps the owner key while the copy can't be wiped; «без стирання» forgets anyway", async () => {
    const { phone, cloud, code, store } = setup()
    await phone.connect({ code })
    await phone.publishNow()
    cloud.offline = true
    await expect(phone.forget()).rejects.toThrow(FORGET_NOT_WIPED)
    expect(phone.status()).toMatchObject({ configured: true, wipePending: true })
    expect(store.secrets.size).toBe(3)
    const st = await phone.forget({ force: true })
    expect(st).toMatchObject({ configured: false, url: null, wipePending: false })
    expect(store.secrets.size).toBe(0)
  })

  it("a new address: the old copy is wiped first; when it can't be, nothing changes", async () => {
    const OTHER_ORIGIN = 'https://vault-phone-2.example.workers.dev'
    const a = fakeCloud()
    const b = fakeCloud()
    const fetchBoth: FakeCloud['fetch'] = (url, init) =>
      (url.startsWith(OTHER_ORIGIN) ? b : a).fetch(url, init)
    const { phone, code } = setup({ cloud: a, fetch: fetchBoth })
    await phone.connect({ code })
    await phone.publishNow()
    const codeB = encodeSetupCode({ v: 1, url: OTHER_ORIGIN, owner: b.owner })
    a.offline = true
    await expect(phone.connect({ code: codeB })).rejects.toThrow(OLD_NOT_WIPED)
    expect(phone.status().url).toBe(ORIGIN)
    a.offline = false
    expect((await phone.connect({ code: codeB })).url).toBe(OTHER_ORIGIN)
    expect(a.env.DB.count('snapshots')).toBe(0)
    await phone.publishNow()
    expect(b.env.DB.count('snapshots')).toBe(1)
  })

  it('the pairing code is copied through the secret clipboard, never returned', async () => {
    const copied: string[] = []
    const { phone, code } = setup({ deps: { copySecret: async (t) => void copied.push(t) } })
    await phone.connect({ code })
    expect(await phone.copyPairing()).toBeUndefined()
    expect(copied).toEqual([(await phone.pairing()).code])
  })

  it('an unchanged base (same fingerprint and day) is not even built', async () => {
    const reads = { n: 0 }
    let print = 'a'
    const { phone, code } = setup({ reads, deps: { fingerprint: () => print } })
    await phone.connect({ code })
    await phone.publishNow()
    const flushed = async (): Promise<void> => {
      ;(phone as unknown as { when: { soon(ms?: number): void } }).when.soon(0)
      await phone.flush(5000)
    }
    await flushed()
    const after = reads.n
    await flushed()
    expect(reads.n).toBe(after)
    print = 'b'
    await flushed()
    expect(reads.n).toBe(after + 1)
  })
})
