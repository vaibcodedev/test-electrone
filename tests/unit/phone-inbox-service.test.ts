/**
 * Adding from the phone end to end through PhoneService: the snapshot hands a paired phone (an old pairing code — no
 * new one) the inbox key, the phone's record is taken on «Опублікувати зараз» and goes out in the same snapshot, the
 * card's counts, the notification; a Worker without the inbox (not updated yet) offers no adding.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PhoneReader, type PhoneFetch } from '@shared/domain/phone/client'
import { PhoneInboxClient } from '@shared/domain/phone/inbox-client'
import { openInboxResult, sealInboxItem } from '@shared/domain/phone/inbox-crypto'
import { INBOX_ITEM_FORMAT } from '@shared/domain/phone/ops'
import { decodePairingCode } from '@shared/domain/phone/pairing'
import type { PhoneConfig } from '@main/core/config-shape'
import type { PhoneTarget } from '@main/services/phone/setup'
import type { PhoneSources } from '@main/services/phone/sources'
import { FakeCloudflare } from '@main/services/phone/cloudflare/fake'
import { fakeCloud, memoryBundle, ORIGIN } from './support/phone'
import { inboxSetup, newItemId, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { PhoneService } = await import('@main/services/phone')
const { NO_PHONE, phoneConfigSchema } = await import('@main/core/config-shape')

class MemoryStore {
  phone: PhoneConfig = { ...structuredClone(NO_PHONE), sections: ['ideas', 'notes', 'clients'] }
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

let s: InboxSetup
afterEach(() => s.close())

async function service(wrap?: (f: PhoneFetch) => PhoneFetch): Promise<{
  phone: InstanceType<typeof PhoneService>
  cloud: ReturnType<typeof fakeCloud>
  arrived: number[]
  changed: string[][]
}> {
  s = await inboxSetup()
  const cloud = fakeCloud()
  const arrived: number[] = []
  const changed: string[][] = []
  const sources = {
    ideas: s.ideas.api(),
    notes: s.knowledge.notesApi(),
    clients: s.v.api.clients,
    projects: s.v.api.projects,
    platforms: s.v.api.platforms,
    pins: { refs: async () => [] },
    timer: { running: async () => null }
  } as unknown as PhoneSources
  const phone = new PhoneService({
    store: new MemoryStore(),
    cipher: keychain,
    fetch: wrap ? wrap(cloud.fetch) : cloud.fetch,
    cloudflare: new FakeCloudflare().fetch,
    bundle: memoryBundle(),
    mode: 'live',
    sources: () => sources,
    appVersion: 'test',
    emit: () => undefined,
    inbox: {
      ledger: s.ledger,
      api: () => s.api,
      changed: (types) => changed.push(types),
      arrived: (n) => arrived.push(n)
    }
  })
  const p = phone as unknown as { attach(t: PhoneTarget): Promise<void> }
  await p.attach({ url: ORIGIN, owner: cloud.owner })
  return { phone, cloud, arrived, changed }
}

/** The phone sends a new idea, sealed with the snapshot's inbox key. */
async function sendIdea(client: PhoneInboxClient, key: string, title: string): Promise<void> {
  const id = newItemId()
  const item = {
    format: INBOX_ITEM_FORMAT,
    protocol: 1,
    id,
    createdAt: 1,
    op: { type: 'idea.create', title }
  }
  await client.put(id, await sealInboxItem(id, JSON.stringify(item), key))
}

describe('adding from the phone', () => {
  it('a paired phone gets the key with the snapshot; its idea arrives and goes out in the next snapshot', async () => {
    const { phone, cloud, arrived, changed } = await service()
    await s.v.api.platforms.create({ name: 'Upwork' })
    await phone.publishNow()
    const pairing = decodePairingCode((await phone.pairing()).code)
    if (!pairing) throw new Error('no pairing')
    expect(pairing.caps).toEqual(['read'])
    const reader = new PhoneReader(cloud.fetch, pairing)
    const first = await reader.load()
    const inbox = first?.snapshot.inbox
    expect(inbox).toMatchObject({ sections: ['clients', 'ideas', 'notes'] })
    expect(inbox?.platforms.map((p) => p.name)).toEqual(['Upwork'])
    if (!inbox) throw new Error('no inbox')

    const id = newItemId()
    const item = {
      format: INBOX_ITEM_FORMAT,
      protocol: 1,
      id,
      createdAt: 1,
      op: { type: 'idea.create', title: 'З телефона' }
    }
    const client = new PhoneInboxClient(cloud.fetch, pairing)
    await client.put(id, await sealInboxItem(id, JSON.stringify(item), inbox.key))
    const st = await phone.publishNow()
    expect(st.inbox).toMatchObject({ supported: true, applied: 1, rejected: 0 })
    expect(arrived).toEqual([1])
    expect(changed).toEqual([['idea']])
    const next = await reader.load(first?.meta.id)
    expect(next?.snapshot.sections.ideas?.map((i) => i.title)).toEqual(['З телефона'])
    const [answer] = await client.status([id])
    expect(JSON.parse(await openInboxResult(id, answer.result ?? '', inbox.key))).toMatchObject({
      state: 'applied'
    })
  })

  it('«Від’єднати» makes a new inbox key', async () => {
    const { phone, cloud } = await service()
    await phone.publishNow()
    const old = decodePairingCode((await phone.pairing()).code)
    const oldKey = (await new PhoneReader(cloud.fetch, old!).load())?.snapshot.inbox?.key
    await phone.disconnect()
    await phone.setEnabled({ enabled: true })
    await phone.publishNow()
    const fresh = decodePairingCode((await phone.pairing()).code)
    const newKey = (await new PhoneReader(cloud.fetch, fresh!).load())?.snapshot.inbox?.key
    expect(newKey).toBeTruthy()
    expect(newKey).not.toBe(oldKey)
  })

  it('«Від’єднати» takes what the phone added before wiping; quitting takes nothing', async () => {
    const { phone, cloud } = await service()
    await phone.publishNow()
    const pairing = decodePairingCode((await phone.pairing()).code)
    if (!pairing) throw new Error('no pairing')
    const key = (await new PhoneReader(cloud.fetch, pairing).load())?.snapshot.inbox?.key ?? ''
    const client = new PhoneInboxClient(cloud.fetch, pairing)
    const put = async (title: string): Promise<void> => {
      const id = newItemId()
      const item = {
        format: INBOX_ITEM_FORMAT,
        protocol: 1,
        id,
        createdAt: 1,
        op: { type: 'idea.create', title }
      }
      await client.put(id, await sealInboxItem(id, JSON.stringify(item), key))
    }
    await put('Перед від’єднанням')
    await phone.disconnect()
    expect(await s.ideas.api().list()).toMatchObject([{ title: 'Перед від’єднанням' }])
    expect(cloud.env.DB.count('inbox')).toBe(0)

    await phone.setEnabled({ enabled: true })
    await phone.publishNow()
    await phone.flush(1000)
    const pulls = cloud.log.filter((l) => l.endsWith('/inbox/pull')).length
    await (phone as unknown as { pull(): Promise<void> }).pull()
    expect(cloud.log.filter((l) => l.endsWith('/inbox/pull')).length).toBe(pulls)
  })

  it('«Від’єднати» offline: nothing is wiped until what the phone sent meanwhile is taken', async () => {
    const { phone, cloud } = await service()
    await phone.publishNow()
    const pairing = decodePairingCode((await phone.pairing()).code)
    if (!pairing) throw new Error('no pairing')
    const key = (await new PhoneReader(cloud.fetch, pairing).load())?.snapshot.inbox?.key ?? ''
    const client = new PhoneInboxClient(cloud.fetch, pairing)
    cloud.offline = true
    expect(await phone.disconnect()).toMatchObject({ enabled: false, wipePending: true })
    cloud.offline = false
    // The phone has not heard of it yet and sends with the keys it has.
    await sendIdea(client, key, 'Поки від’єднувався')
    // The retry (publishing off) takes it, then wipes.
    await (phone as unknown as { run(force: boolean): Promise<void> }).run(false)
    expect(await s.ideas.api().list()).toMatchObject([{ title: 'Поки від’єднувався' }])
    expect(phone.status()).toMatchObject({ wipePending: false })
    expect(cloud.env.DB.count('inbox')).toBe(0)
    await expect(new PhoneReader(cloud.fetch, pairing).current()).rejects.toMatchObject({
      status: 401
    })
  })

  // 210 sealed items through the real Worker: CPU-bound, slow when the whole suite runs in parallel.
  it(
    'a queue longer than one cycle is taken whole before a wipe',
    { timeout: 20_000 },
    async () => {
      const { phone, cloud } = await service()
      await phone.publishNow()
      const pairing = decodePairingCode((await phone.pairing()).code)
      if (!pairing) throw new Error('no pairing')
      const key = (await new PhoneReader(cloud.fetch, pairing).load())?.snapshot.inbox?.key ?? ''
      const client = new PhoneInboxClient(cloud.fetch, pairing)
      for (let i = 0; i < 210; i++) await sendIdea(client, key, `Ідея ${i}`)
      await phone.disconnect()
      expect((await s.ideas.api().list({ limit: 500 })).length).toBe(210)
      expect(phone.status()).toMatchObject({ wipePending: false })
    }
  )

  it('publishing off: what the phone sent is still taken', async () => {
    const { phone, cloud } = await service()
    await phone.publishNow()
    const pairing = decodePairingCode((await phone.pairing()).code)
    if (!pairing) throw new Error('no pairing')
    const key = (await new PhoneReader(cloud.fetch, pairing).load())?.snapshot.inbox?.key ?? ''
    await phone.setEnabled({ enabled: false })
    await sendIdea(new PhoneInboxClient(cloud.fetch, pairing), key, 'Без публікації')
    const commits = cloud.log.filter((l) => l.endsWith('/commit')).length
    await (phone as unknown as { pull(): Promise<void> }).pull()
    expect(await s.ideas.api().list()).toMatchObject([{ title: 'Без публікації' }])
    expect(cloud.log.filter((l) => l.endsWith('/commit')).length).toBe(commits)
  })

  it('a Worker without the inbox: nothing breaks, the snapshot offers no adding', async () => {
    const oldWorker =
      (f: PhoneFetch): PhoneFetch =>
      async (url, init) =>
        new URL(url).pathname.startsWith('/api/v1/inbox/')
          ? { status: 404, text: async () => '{"error":"not-found"}' }
          : f(url, init)
    const { phone, cloud } = await service(oldWorker)
    const st = await phone.publishNow()
    expect(st).toMatchObject({ state: 'idle', error: null, inbox: { supported: false } })
    const pairing = decodePairingCode((await phone.pairing()).code)
    const loaded = await new PhoneReader(cloud.fetch, pairing!).load()
    expect(loaded?.snapshot.inbox).toBeUndefined()
  })
})
