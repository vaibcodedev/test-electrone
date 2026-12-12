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
import type { PhoneTarget } from '@main/services/phone/setup'
import type { PhoneSources } from '@main/services/phone/sources'
import { fakeCloud, memoryBundle, ORIGIN, type FakeCloud } from './support/phone'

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
const { OLD_NOT_WIPED } = await import('@main/services/phone/setup')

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
  decrypt: (s: string): string => {
    // Encrypted on another computer or by another user: the OS keychain can't open it.
    if (s === 'enc:foreign') throw new Error('cannot decrypt')
    return Buffer.from(s.slice(4), 'base64').toString()
  }
}

const notes = (): PhoneSources =>
  ({
    notes: {
      list: async () => [
        { id: 'n1', updatedAt: 1, tags: [], title: 'Нотатка', body: '', folder: '' }
      ]
    },
    pins: { refs: async () => [] },
    timer: { running: async () => null }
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
  /** A storage set up by hand in an earlier beta, at ORIGIN. */
  manual: FakeCloud
  store: MemoryStore
  phone: InstanceType<typeof PhoneService>
  bundle: ReturnType<typeof memoryBundle>
  statuses: PhoneStatus[]
}

function setup(mode: 'live' | 'off' = 'live', autoUpdate = false): Setup {
  const cf = new FakeCloudflare(TOKEN)
  const worker = fakeCloud()
  const manual = fakeCloud()
  const store = new MemoryStore()
  store.phone = { ...store.phone, sections: ['notes'] }
  const statuses: PhoneStatus[] = []
  const bundle = memoryBundle()
  const phone = new PhoneService({
    store,
    cipher: keychain,
    // The Worker answers with the owner key Vault uploaded to it.
    fetch: (url, init) => {
      if (url.startsWith(ORIGIN)) return manual.fetch(url, init)
      worker.env.OWNER_KEY = String(binding(cf, 'OWNER_KEY')?.text ?? '')
      return worker.fetch(url, init)
    },
    cloudflare: cf.fetch,
    bundle,
    mode,
    autoUpdate,
    sources: notes,
    appVersion: '0.1.0-beta.96',
    emit: (s) => statuses.push(s)
  })
  return { cf, worker, manual, store, phone, bundle, statuses }
}

/** Connected to the hand-made storage the way an earlier beta left it. */
async function connectManual(s: Setup): Promise<void> {
  const p = s.phone as unknown as { attach(t: PhoneTarget): Promise<void> }
  await p.attach({ url: ORIGIN, owner: s.manual.owner })
  await s.phone.publishNow()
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
    await expect(phone.setupCloud({ accountId: 'c'.repeat(32) })).rejects.toThrow(
      errors.ACCOUNT_GONE
    )
    expect(await phone.setupCloud({ accountId: other.id })).toEqual({ accounts: null })
    expect(store.phone.cloud?.accountId).toBe(other.id)
    // Taken: another account is not picked over it.
    await expect(phone.setupCloud({ accountId: ACCOUNT })).rejects.toThrow(errors.OTHER_ACCOUNT)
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

describe('«Телефон» on Cloudflare: never stuck, never orphaned', () => {
  it('switching from a hand-made storage whose copy cannot be wiped: not ready, the old one untouched', async () => {
    const s = setup()
    await connectManual(s)
    const owner = s.store.secrets.get('phone:owner')
    s.manual.offline = true
    await expect(s.phone.setupCloud({ token: TOKEN })).rejects.toThrow(OLD_NOT_WIPED)
    expect(s.phone.status()).toMatchObject({
      configured: true,
      url: ORIGIN,
      cloud: { state: 'partial' }
    })
    expect(s.store.secrets.get('phone:owner')).toBe(owner)
    // «Скасувати й прибрати» deletes only what Vault created; publishing to the old storage goes on.
    await s.phone.removeCloud()
    expect(s.cf.workers.size).toBe(0)
    expect(s.cf.databases.size).toBe(0)
    expect(s.phone.status()).toMatchObject({
      configured: true,
      url: ORIGIN,
      cloud: { state: 'none' }
    })
    expect(s.store.secrets.get('phone:owner')).toBe(owner)
    // Back online, the switch goes through and wipes the old copy.
    s.manual.offline = false
    await s.phone.setupCloud({ token: TOKEN })
    expect(s.phone.status().cloud.state).toBe('ready')
    expect(s.manual.env.DB.count('snapshots')).toBe(0)
  })

  it('a token Vault cannot read is no token: the card asks for a new one', () => {
    const { phone, store } = setup()
    store.secrets.set('phone:cloudflare', 'enc:foreign')
    expect(phone.status().cloud.token).toBe(false)
  })

  it('a token of another account never leaves the storage behind: refused until it is deleted or forgotten', async () => {
    const { cf, phone, store } = setup()
    await phone.setupCloud({ token: TOKEN })
    await phone.forget()
    const rec = store.phone.cloud
    const other = { id: 'b'.repeat(32), name: 'Інший' }
    cf.accounts = [other]
    await expect(phone.setupCloud({ token: TOKEN })).rejects.toThrow(errors.OTHER_ACCOUNT)
    cf.accounts = [{ id: ACCOUNT, name: 'Мій' }, other]
    await expect(phone.setupCloud({ accountId: other.id })).rejects.toThrow(errors.OTHER_ACCOUNT)
    expect(store.phone.cloud).toEqual(rec)
    expect(cf.workers.size).toBe(1)
    // «Забути без видалення»: then the other account is fine.
    await phone.forgetCloud()
    expect(store.phone.cloud).toBeNull()
    cf.accounts = [other]
    await phone.setupCloud({ token: TOKEN })
    expect(store.phone.cloud?.accountId).toBe(other.id)
  })

  it('«Оновити сховище» after the workers.dev subdomain was renamed: the same Worker at its new address', async () => {
    const { cf, phone, store } = setup()
    await phone.setupCloud({ token: TOKEN })
    cf.subdomains.set(ACCOUNT, 'renamed')
    const st = await phone.updateCloud()
    expect(st.url).toBe(`https://${store.phone.cloud?.scriptName}.renamed.workers.dev`)
    expect(st.cloud.state).toBe('ready')
    expect(cf.workers.size).toBe(1)
    expect(decodePairingCode((await phone.pairing()).code)?.url).toBe(st.url)
  })

  it('«Забути» on Vault’s own storage keeps the way to delete it, and to connect again', async () => {
    const { cf, phone, store } = setup()
    await phone.setupCloud({ token: TOKEN })
    const st = await phone.forget({ force: true })
    expect(st).toMatchObject({
      configured: false,
      url: null,
      cloud: { state: 'partial', token: true }
    })
    expect(store.secrets.has('phone:owner')).toBe(false)
    await phone.setupCloud()
    expect(phone.status()).toMatchObject({ configured: true, cloud: { state: 'ready' } })
    await phone.forget()
    await phone.removeCloud()
    expect(cf.workers.size).toBe(0)
    expect(cf.databases.size).toBe(0)
    expect(phone.status().cloud).toMatchObject({ state: 'none', token: false })
  })

  it('a saved token can be forgotten (after not choosing an account, say)', async () => {
    const { cf, phone } = setup()
    cf.accounts.push({ id: 'b'.repeat(32), name: 'Робочий' })
    await phone.setupCloud({ token: TOKEN })
    expect(phone.status().cloud).toMatchObject({ state: 'none', token: true })
    const before = cf.log.length
    await phone.forgetCloud()
    expect(phone.status().cloud.token).toBe(false)
    expect(cf.log.length).toBe(before)
  })
})

describe('«Телефон» on Cloudflare: the update after an update of Vault', () => {
  /**
   * Set up with the saved token by the Vault `deployedBy` (undefined — one before the record kept it), then this Vault
   * (0.1.0-beta.96) ships another Worker and phone app.
   */
  async function outdated(
    autoUpdate = true,
    deployedBy: string | undefined = '0.1.0-beta.95'
  ): Promise<Setup> {
    const s = setup('live', autoUpdate)
    await s.phone.setupCloud({ token: TOKEN })
    const rec = s.store.phone.cloud
    if (!rec) throw new Error('no record')
    expect(rec.appVersion).toBe('0.1.0-beta.96')
    s.store.updatePhone({ cloud: { ...rec, appVersion: deployedBy } })
    s.bundle.current = { ...s.bundle.current, version: 'v2' }
    s.cf.log.length = 0
    return s
  }

  it('only when this Vault is newer than the one that deployed: a downgrade waits for the button', async () => {
    const older = await outdated(true, undefined)
    await older.phone.autoUpdateCloud()
    expect(older.store.phone.cloud).toMatchObject({ version: 'v2', appVersion: '0.1.0-beta.96' })
    for (const by of ['0.1.0-beta.97', '0.1.0-beta.96']) {
      const newer = await outdated(true, by)
      await newer.phone.autoUpdateCloud()
      expect(newer.cf.log).toEqual([])
      // Told as one this Vault won't do by itself (not «Vault оновлює його сам»).
      expect(newer.phone.status().cloud).toMatchObject({
        updateAvailable: true,
        auto: { state: 'failed', reason: 'newer' }
      })
      // «Оновити сховище» by hand still puts this Vault's there.
      await newer.phone.updateCloud()
      expect(newer.store.phone.cloud).toMatchObject({
        version: 'v2',
        appVersion: '0.1.0-beta.96'
      })
    }
  })

  it('updates by itself with the saved token: keys stay, nothing is left to do', async () => {
    const { phone, store, cf } = await outdated()
    const owner = binding(cf, 'OWNER_KEY')?.text
    await phone.autoUpdateCloud()
    expect(phone.status().cloud).toMatchObject({
      updateAvailable: false,
      auto: { state: 'done', reason: null }
    })
    expect(store.phone.cloud?.version).toBe('v2')
    expect(binding(cf, 'OWNER_KEY')?.text).toBe(owner)
    // Up to date: another call asks Cloudflare nothing.
    const before = cf.log.length
    await phone.autoUpdateCloud()
    expect(cf.log.length).toBe(before)
  })

  it('offline: tries again later by itself', async () => {
    vi.useFakeTimers()
    try {
      const { phone, cf } = await outdated()
      cf.failOn(/^GET .*\/workers\/scripts$/, 'offline')
      await phone.autoUpdateCloud()
      expect(phone.status().cloud.auto).toEqual({ state: 'retry', reason: null })
      await vi.advanceTimersByTimeAsync(10 * 60_000)
      await vi.waitFor(() =>
        expect(phone.status().cloud).toMatchObject({
          updateAvailable: false,
          auto: { state: 'done' }
        })
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('a refused or missing token, a missing permission: the person’s step, no retry', async () => {
    const a = await outdated()
    a.cf.token = 'revoked_' + 'z'.repeat(40)
    await a.phone.autoUpdateCloud()
    expect(a.phone.status().cloud).toMatchObject({
      token: false,
      updateAvailable: true,
      auto: { state: 'failed', reason: 'token' }
    })
    // Without a token nothing goes out at all.
    const sent = a.cf.log.length
    await a.phone.autoUpdateCloud()
    expect(a.cf.log.length).toBe(sent)
    expect(a.phone.status().cloud.auto.reason).toBe('token')
    const b = await outdated()
    b.cf.failOn(/^GET .*\/workers\/scripts$/, { status: 403, codes: [10000] })
    await b.phone.autoUpdateCloud()
    expect(b.phone.status().cloud.auto).toEqual({ state: 'failed', reason: 'permission' })
    // «Оновити сховище» by hand finishes it.
    await b.phone.updateCloud()
    expect(b.phone.status().cloud).toMatchObject({
      updateAvailable: false,
      auto: { state: 'done' }
    })
  })

  it('never creates anything: a Worker, a database or an address deleted in the dashboard stays deleted', async () => {
    const a = await outdated()
    a.cf.workers.clear()
    await a.phone.autoUpdateCloud()
    expect(a.phone.status().cloud.auto).toEqual({ state: 'failed', reason: 'missing' })
    expect(a.cf.workers.size).toBe(0)
    expect(a.cf.log.every((l) => l.startsWith('GET '))).toBe(true)
    const b = await outdated()
    b.cf.databases.clear()
    await b.phone.autoUpdateCloud()
    expect(b.phone.status().cloud.auto.reason).toBe('missing')
    expect(b.cf.databases.size).toBe(0)
    const c = await outdated()
    c.cf.subdomains.clear()
    await c.phone.autoUpdateCloud()
    expect(c.phone.status().cloud.auto.reason).toBe('missing')
    expect(c.cf.subdomains.size).toBe(0)
  })

  it('off unless asked (automated runs), and never in «Тестовий режим»', async () => {
    const { phone, cf } = await outdated(false)
    await phone.autoUpdateCloud()
    expect(cf.log).toEqual([])
    expect(phone.status().cloud.auto.state).toBe('idle')
    const off = setup('off', true)
    await off.phone.autoUpdateCloud()
    expect(off.cf.log).toEqual([])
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
