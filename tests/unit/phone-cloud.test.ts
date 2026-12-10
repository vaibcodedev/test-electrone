/**
 * «Телефон» set up from Vault on the person's Cloudflare, against a pretend Cloudflare API (FakeCloudflare) and the
 * real Worker handler: the whole setup with one token, several accounts, nothing of the account touched that Vault
 * did not create, a setup that stopped half-way and continues, a refused token, «Оновити сховище», «Видалити
 * сховище» — and the token never in the status, its events or the log.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PhoneReader } from '@shared/domain/phone/client'
import { decodePairingCode } from '@shared/domain/phone/pairing'
import type { PhoneStatus } from '@shared/domain/phone/status'
import type { PhoneConfig } from '@main/core/config-shape'
import { FakeCloudflare } from '@main/services/phone/cloudflare/fake'
import type { PhoneSources } from '@main/services/phone/sources'
import { fakeCloud, memoryBundle, type FakeCloud } from './support/phone'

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
const errors = await import('@main/services/phone/cloudflare/errors')
const { reserve } = await import('@main/services/phone/cloudflare/deploy')
const { folderBundle } = await import('@main/services/phone/cloudflare/bundle')
const { CloudflareClient } = await import('@main/services/phone/cloudflare/client')

const TOKEN = 'cf_' + 'x'.repeat(40)
const ACCOUNT = 'a'.repeat(32)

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

const notes = (): PhoneSources =>
  ({
    notes: {
      list: async () => [
        { id: 'n1', updatedAt: 1, tags: [], title: 'Нотатка', body: '', folder: '' }
      ]
    }
  }) as unknown as PhoneSources

/** The deployed Worker's binding of that name (its owner key, its database). */
function binding(cf: FakeCloudflare, name: string): Record<string, unknown> | undefined {
  const [worker] = [...cf.workers.values()].filter((w) => w.account === ACCOUNT)
  const list = (worker?.metadata.bindings ?? []) as Record<string, unknown>[]
  return list.find((b) => b.name === name)
}

interface Setup {
  cf: FakeCloudflare
  worker: FakeCloud
  store: MemoryStore
  phone: InstanceType<typeof PhoneService>
  bundle: ReturnType<typeof memoryBundle>
  statuses: PhoneStatus[]
}

function setup(mode: 'live' | 'off' = 'live'): Setup {
  const cf = new FakeCloudflare(TOKEN)
  const worker = fakeCloud()
  const store = new MemoryStore()
  store.phone = { ...store.phone, sections: ['notes'] }
  const statuses: PhoneStatus[] = []
  const bundle = memoryBundle()
  const phone = new PhoneService({
    store,
    cipher: keychain,
    // The Worker answers with the owner key Vault uploaded to it.
    fetch: (url, init) => {
      worker.env.OWNER_KEY = String(binding(cf, 'OWNER_KEY')?.text ?? '')
      return worker.fetch(url, init)
    },
    cloudflare: cf.fetch,
    bundle,
    mode,
    sources: notes,
    appVersion: 'test',
    emit: (s) => statuses.push(s)
  })
  return { cf, worker, store, phone, bundle, statuses }
}

afterEach(() => {
  logged.length = 0
})

describe('«Телефон» on Cloudflare: setting up', () => {
  it('one token: database, schema, workers.dev, files, Worker — connected and publishing', async () => {
    const { cf, worker, phone, store } = setup()
    expect(phone.status().cloud).toMatchObject({ state: 'none', token: false, bundled: true })
    expect(await phone.setupCloud({ token: TOKEN })).toEqual({ accounts: null })
    const st = phone.status()
    expect(st).toMatchObject({ configured: true, enabled: true })
    expect(st.cloud).toMatchObject({
      state: 'ready',
      token: true,
      updateAvailable: false,
      step: null
    })
    const rec = store.phone.cloud
    if (!rec) throw new Error('no record')
    // A new account: its workers.dev subdomain was registered.
    expect(st.url).toBe(`https://${rec.scriptName}.${rec.subdomain}.workers.dev`)
    expect(cf.subdomains.get(ACCOUNT)).toBe(rec.subdomain)
    const db = cf.databases.get(rec.databaseId ?? '')
    expect(db?.migrations).toEqual(['0001_init.sql'])
    const w = cf.workers.get(rec.scriptName)
    expect(w).toMatchObject({ workersDev: true, code: memoryBundle().current.worker })
    expect(w?.metadata).toMatchObject({
      main_module: 'worker.js',
      assets: {
        jwt: 'completion-token',
        config: { not_found_handling: 'single-page-application', run_worker_first: true }
      }
    })
    expect(binding(cf, 'DB')).toEqual({ type: 'd1', name: 'DB', database_id: rec.databaseId })
    expect(binding(cf, 'ASSETS')).toEqual({ type: 'assets', name: 'ASSETS' })
    expect(cf.files.size).toBe(3)
    // Publishing goes to the new Worker; the phone reads it with the pairing code.
    await phone.publishNow()
    const pairing = decodePairingCode((await phone.pairing()).code)
    if (!pairing) throw new Error('bad pairing code')
    const loaded = await new PhoneReader(worker.fetch, pairing).load()
    expect(loaded?.snapshot.sections.notes?.map((n) => n.title)).toEqual(['Нотатка'])
    // The owner key of the deploy is the one Vault publishes with; nothing pending is left.
    expect(store.secrets.has('phone:owner-next')).toBe(false)
  })

  it('the token: kept only encrypted, never in the status, its events or the log', async () => {
    const { phone, store, statuses, cf } = setup()
    await phone.setupCloud({ token: TOKEN })
    cf.failOn(/workers\/scripts\/[^/]+$/, 'offline')
    await phone.updateCloud().catch(() => undefined)
    const told = JSON.stringify([statuses, phone.status(), logged])
    expect(told).not.toContain(TOKEN)
    expect(told).not.toContain(String(binding(cf, 'OWNER_KEY')?.text))
    for (const v of store.secrets.values()) expect(v.startsWith('enc:')).toBe(true)
    expect(JSON.stringify(store.phone)).not.toContain(TOKEN)
  })

  it('several accounts: asks which one, then continues with the saved token', async () => {
    const { cf, phone, store } = setup()
    const other = { id: 'b'.repeat(32), name: 'Робочий' }
    cf.accounts.push(other)
    const r = await phone.setupCloud({ token: TOKEN })
    expect(r.accounts).toEqual(cf.accounts)
    expect(cf.log).toEqual(['GET /accounts'])
    expect(store.phone.cloud).toBeNull()
    expect(phone.status().cloud.token).toBe(true)
    expect(await phone.setupCloud({ accountId: other.id })).toEqual({ accounts: null })
    expect(store.phone.cloud?.accountId).toBe(other.id)
    await expect(phone.setupCloud({ accountId: 'c'.repeat(32) })).rejects.toThrow(
      errors.ACCOUNT_GONE
    )
  })

  it('never touches a Worker or a database Vault did not create', async () => {
    const { cf, phone } = setup()
    cf.workers.set('vault-phone', {
      account: ACCOUNT,
      metadata: { mine: true },
      code: 'theirs',
      workersDev: true
    })
    cf.databases.set('11111111-1111-4111-8111-111111111111', {
      account: ACCOUNT,
      name: 'vault-phone',
      sql: [],
      migrations: []
    })
    await phone.setupCloud({ token: TOKEN })
    await phone.updateCloud()
    await phone.removeCloud()
    expect(cf.workers.get('vault-phone')).toMatchObject({
      code: 'theirs',
      metadata: { mine: true }
    })
    expect(cf.databases.get('11111111-1111-4111-8111-111111111111')?.sql).toEqual([])
    expect(cf.log.filter((l) => /vault-phone$|1111-111111111111/.test(l))).toEqual([])
    expect(cf.workers.size).toBe(1)
    expect(cf.databases.size).toBe(1)
  })

  it('a reserved name is one nothing on the account has', async () => {
    const cf = new FakeCloudflare(TOKEN)
    cf.workers.set('vault-phone-aaaaaaaa', {
      account: ACCOUNT,
      metadata: {},
      code: '',
      workersDev: false
    })
    cf.databases.set('22222222-2222-4222-8222-222222222222', {
      account: ACCOUNT,
      name: 'vault-phone-bbbbbbbb',
      sql: [],
      migrations: []
    })
    const names = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc']
    let saved: PhoneConfig['cloud'] = null
    const rec = await reserve(
      {
        client: new CloudflareClient(cf.fetch, TOKEN),
        record: () => saved,
        save: (r) => void (saved = r),
        step: () => undefined,
        suffix: () => names.shift() ?? 'zzzzzzzz'
      },
      ACCOUNT
    )
    expect(rec).toMatchObject({
      scriptName: 'vault-phone-cccccccc',
      uploaded: false,
      version: null
    })
    expect(saved).toEqual(rec)
  })

  it('stopped half-way: «Продовжити» picks up where it stopped, with the same database and owner key', async () => {
    const { cf, phone, store } = setup()
    cf.failOn(/^POST .*\/workers\/scripts\/[^/]+\/subdomain$/, 'offline')
    await expect(phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.CF_OFFLINE)
    const st = phone.status()
    expect(st).toMatchObject({ configured: false })
    expect(st.cloud).toMatchObject({ state: 'partial', token: true, step: null })
    const firstOwner = binding(cf, 'OWNER_KEY')?.text
    expect(store.phone.cloud?.uploaded).toBe(true)
    await phone.setupCloud()
    expect(phone.status()).toMatchObject({ configured: true, cloud: { state: 'ready' } })
    expect(cf.databases.size).toBe(1)
    expect(cf.workers.size).toBe(1)
    expect(binding(cf, 'OWNER_KEY')?.text).toBe(firstOwner)
    // The schema was applied once: d1_migrations remembers it.
    const db = [...cf.databases.values()][0]
    expect(db.migrations).toEqual(['0001_init.sql'])
  })

  it('a refused token is forgotten and asked for again; a missing one — too', async () => {
    const { cf, phone } = setup()
    await expect(phone.setupCloud()).rejects.toThrow(errors.NEED_TOKEN)
    await expect(phone.setupCloud({ token: 'wrong_' + 'y'.repeat(40) })).rejects.toThrow(
      errors.TOKEN_REFUSED
    )
    expect(phone.status().cloud.token).toBe(false)
    await phone.setupCloud({ token: TOKEN })
    cf.token = 'revoked_' + 'z'.repeat(40)
    await expect(phone.updateCloud()).rejects.toThrow(errors.TOKEN_REFUSED)
    expect(phone.status().cloud.token).toBe(false)
    expect(phone.status().configured).toBe(true)
  })

  it('Cloudflare’s own refusals in plain words: D1 limit, no permission, the address', async () => {
    const a = setup()
    a.cf.failOn(/^POST .*\/d1\/database$/, { status: 400, codes: [7406] })
    await expect(a.phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.D1_LIMIT)
    const b = setup()
    b.cf.failOn(/^GET .*\/workers\/scripts$/, { status: 403, codes: [10000] })
    await expect(b.phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.TOKEN_LACKS)
    expect(b.phone.status().cloud.token).toBe(true)
    const c = setup()
    c.cf.subdomains.set('other', 'vault-taken')
    c.cf.failOn(/^PUT .*\/workers\/subdomain$/, { status: 409, codes: [10031] }, 5)
    await expect(c.phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.NO_SUBDOMAIN)
    // A taken name: the next one is tried.
    const d = setup()
    d.cf.failOn(/^PUT .*\/workers\/subdomain$/, { status: 409, codes: [10031] }, 2)
    await d.phone.setupCloud({ token: TOKEN })
    expect(d.phone.status().cloud.state).toBe('ready')
  })

  it('«Тестовий режим» and a build without the phone app: nothing is sent', async () => {
    const off = setup('off')
    await expect(off.phone.setupCloud({ token: TOKEN })).rejects.toThrow(UNAVAILABLE_IN_SANDBOX)
    expect(off.cf.log).toEqual([])
    const bare = setup()
    bare.bundle.current = { ...bare.bundle.current, version: '' }
    expect(bare.phone.status().cloud.bundled).toBe(false)
    await expect(bare.phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.NOT_BUILT)
    expect(bare.cf.log).toEqual([])
  })
})

describe('«Телефон» on Cloudflare: updating and deleting', () => {
  it('a newer bundle: «Оновити сховище» uploads it, keys and data stay, new migrations run once', async () => {
    const { cf, phone, bundle, store } = setup()
    await phone.setupCloud({ token: TOKEN })
    await phone.publishNow()
    const code = (await phone.pairing()).code
    const owner = binding(cf, 'OWNER_KEY')?.text
    bundle.current = {
      ...bundle.current,
      version: 'v2',
      worker: 'export default { fetch: () => new Response("v2") }',
      migrations: [
        ...bundle.current.migrations,
        { name: '0002_more.sql', sql: 'CREATE TABLE IF NOT EXISTS more (x TEXT);' }
      ]
    }
    expect(phone.status().cloud.updateAvailable).toBe(true)
    const st = await phone.updateCloud()
    expect(st.cloud).toMatchObject({ state: 'ready', updateAvailable: false })
    expect(store.phone.cloud?.version).toBe('v2')
    const w = cf.workers.get(store.phone.cloud?.scriptName ?? '')
    expect(w?.code).toContain('v2')
    expect(binding(cf, 'OWNER_KEY')?.text).toBe(owner)
    expect((await phone.pairing()).code).toBe(code)
    expect([...cf.databases.values()][0].migrations).toEqual(['0001_init.sql', '0002_more.sql'])
    await phone.updateCloud()
    expect([...cf.databases.values()][0].migrations).toEqual(['0001_init.sql', '0002_more.sql'])
  })

  it('«Видалити сховище» deletes the Worker and the database, then forgets everything', async () => {
    const { cf, phone, store } = setup()
    await phone.setupCloud({ token: TOKEN })
    const st = await phone.removeCloud()
    expect(cf.workers.size).toBe(0)
    expect(cf.databases.size).toBe(0)
    expect(st).toMatchObject({
      configured: false,
      url: null,
      enabled: false,
      cloud: { state: 'none' }
    })
    expect(store.secrets.size).toBe(0)
    expect(store.phone.cloud).toBeNull()
  })

  it('deleting fails half-way: tried again, nothing is forgotten until it is done', async () => {
    const { cf, phone, store } = setup()
    await phone.setupCloud({ token: TOKEN })
    cf.failOn(/^DELETE .*\/d1\/database\//, 'offline')
    await expect(phone.removeCloud()).rejects.toThrow(errors.CF_OFFLINE)
    expect(cf.workers.size).toBe(0)
    expect(phone.status()).toMatchObject({ configured: true })
    expect(store.phone.cloud).toMatchObject({ uploaded: false })
    await phone.removeCloud()
    expect(cf.databases.size).toBe(0)
    expect(phone.status().configured).toBe(false)
  })

  it('a half-done setup can be cancelled: only that attempt is removed', async () => {
    const { cf, phone, store } = setup()
    cf.failOn(/^PUT .*\/workers\/scripts\/[^/]+$/, 'offline')
    await expect(phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.CF_OFFLINE)
    expect(cf.databases.size).toBe(1)
    await phone.removeCloud()
    expect(cf.databases.size).toBe(0)
    // The Worker was never uploaded: nothing of that name is deleted.
    expect(cf.log.some((l) => l.startsWith('DELETE') && l.includes('/workers/scripts/'))).toBe(
      false
    )
    expect(store.phone.cloud).toBeNull()
    expect(phone.status().cloud).toMatchObject({ state: 'none', token: false })
  })
})

describe('the shipped bundle', () => {
  const dirs: string[] = []
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
  })

  it('reads out/phone: the version, the app files with their types, the Worker and the migrations', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vault-phone-bundle-'))
    dirs.push(dir)
    mkdirSync(join(dir, 'pwa', 'assets'), { recursive: true })
    mkdirSync(join(dir, 'worker'))
    mkdirSync(join(dir, 'migrations'))
    writeFileSync(join(dir, 'bundle.json'), '{ "version": "abc" }')
    writeFileSync(join(dir, 'pwa', 'index.html'), '<!doctype html>')
    writeFileSync(join(dir, 'pwa', 'assets', 'app.js'), 'x')
    writeFileSync(join(dir, 'worker', 'worker.js'), 'export default {}')
    writeFileSync(join(dir, 'migrations', '0002_b.sql'), 'B')
    writeFileSync(join(dir, 'migrations', '0001_a.sql'), 'A')
    const source = folderBundle(dir)
    expect(source.version()).toBe('abc')
    const b = await source.load()
    expect(b.assets.map((a) => [a.path, a.type]).sort()).toEqual([
      ['/assets/app.js', 'text/javascript; charset=utf-8'],
      ['/index.html', 'text/html; charset=utf-8']
    ])
    expect(b.migrations.map((m) => m.name)).toEqual(['0001_a.sql', '0002_b.sql'])
    expect(b.worker).toBe('export default {}')
    expect(folderBundle(join(dir, 'missing')).version()).toBeNull()
  })
})
