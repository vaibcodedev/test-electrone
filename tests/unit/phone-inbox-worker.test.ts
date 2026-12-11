/**
 * The Worker's inbox (stage 2) over a fake D1: the phone's read token appends and asks about its items but never
 * pulls, answers or writes a snapshot; the owner pulls and answers only as the writer; retries never make a second
 * item; size and count limits; answered items fade after the TTL; a wipe takes the inbox too.
 */
import { describe, expect, it } from 'vitest'
import { PhoneHttpError, PhoneWriter } from '@shared/domain/phone/client'
import { sha256 } from '@shared/domain/phone/crypto'
import { randomToken, toBase64Url, randomBytes } from '@shared/domain/phone/encoding'
import { PhoneInboxClient } from '@shared/domain/phone/inbox-client'
import {
  INBOX_DONE_TTL_MS,
  INBOX_ITEM_TEXT_MAX,
  INBOX_PENDING_MAX,
  inboxItemRoute,
  ROUTES
} from '@shared/domain/phone/protocol'
import { handle } from '../../cloud/src/worker'
import { fakeCloud, ORIGIN, type FakeCloud } from './support/phone'

const INSTALL = 'AAAAAAAAAAAAAAAAAAAAAA'
const OTHER = 'BBBBBBBBBBBBBBBBBBBBBB'
const newId = (): string => toBase64Url(randomBytes(16))

interface Setup {
  cloud: FakeCloud
  writer: PhoneWriter
  phone: PhoneInboxClient
  read: string
  clock: { now: number }
}

async function ready(): Promise<Setup> {
  const clock = { now: 1_000_000 }
  const cloud = fakeCloud(() => clock.now)
  const writer = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, INSTALL)
  const read = randomToken()
  await writer.claim(false)
  await writer.setReader(await sha256(read))
  return {
    cloud,
    writer,
    read,
    clock,
    phone: new PhoneInboxClient(cloud.fetch, { url: ORIGIN, read })
  }
}

const raw = (
  cloud: FakeCloud,
  method: 'POST' | 'PUT' | 'GET',
  path: string,
  token: string | null,
  body?: string
): Promise<Response> =>
  handle(
    new Request(`${ORIGIN}${path}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: method === 'GET' ? undefined : body
    }),
    cloud.env
  )

describe('the inbox: who may do what', () => {
  it('the phone appends and asks; it can neither pull nor answer, the owner key does not append', async () => {
    const { cloud, read, phone } = await ready()
    const id = newId()
    expect(await phone.put(id, 'c2VhbGVk')).toEqual({ id, state: 'pending' })
    expect(await phone.status([id])).toEqual([{ id, state: 'pending', result: null }])
    const pull = JSON.stringify({ installId: INSTALL })
    expect((await raw(cloud, 'POST', ROUTES.inboxPull, read, pull)).status).toBe(401)
    const ack = JSON.stringify({
      installId: INSTALL,
      items: [{ id, state: 'applied', result: 'eA' }]
    })
    expect((await raw(cloud, 'POST', ROUTES.inboxAck, read, ack)).status).toBe(401)
    expect((await raw(cloud, 'PUT', inboxItemRoute(newId()), cloud.owner, 'eA')).status).toBe(401)
    expect((await raw(cloud, 'PUT', inboxItemRoute(newId()), null, 'eA')).status).toBe(401)
    expect((await raw(cloud, 'PUT', inboxItemRoute(newId()), randomToken(), 'eA')).status).toBe(401)
    // The read token still can't write a snapshot.
    const begin = JSON.stringify({ installId: INSTALL, id: newId(), chunks: 1 })
    expect((await raw(cloud, 'POST', ROUTES.snapshots, read, begin)).status).toBe(401)
    expect(cloud.env.DB.count('inbox')).toBe(1)
  })

  it('only the writer pulls and answers; another copy of Vault is refused', async () => {
    const { cloud, phone } = await ready()
    await phone.put(newId(), 'eA')
    const dev = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, OTHER)
    await expect(dev.pullInbox()).rejects.toMatchObject({ status: 409, code: 'other-writer' })
    await expect(
      dev.ackInbox([{ id: newId(), state: 'applied', result: 'eA' }])
    ).rejects.toBeInstanceOf(PhoneHttpError)
  })

  it('no reader registered — the phone gets 401', async () => {
    const cloud = fakeCloud()
    const phone = new PhoneInboxClient(cloud.fetch, { url: ORIGIN, read: randomToken() })
    await expect(phone.put(newId(), 'eA')).rejects.toMatchObject({ status: 401 })
  })
})

describe('the inbox: items', () => {
  it('a retry with the same id is one item; Vault answers, the phone reads the answer', async () => {
    const { writer, phone, cloud } = await ready()
    const a = newId()
    const b = newId()
    await phone.put(a, 'Zmlyc3Q')
    await phone.put(a, 'c2Vjb25k')
    await phone.put(b, 'dGhpcmQ')
    const pulled = await writer.pullInbox()
    expect(pulled.items.map((i) => [i.id, i.data])).toEqual([
      [a, 'Zmlyc3Q'],
      [b, 'dGhpcmQ']
    ])
    expect(pulled.more).toBe(false)
    await writer.ackInbox([
      { id: a, state: 'applied', result: 'b2s' },
      { id: b, state: 'rejected', result: 'bm8' }
    ])
    expect(await phone.status([a, b, newId()])).toMatchObject([
      { id: a, state: 'applied', result: 'b2s' },
      { id: b, state: 'rejected', result: 'bm8' },
      { state: 'unknown', result: null }
    ])
    expect((await writer.pullInbox()).items).toEqual([])
    // Sent again after the answer: still the answered item, not a new one.
    expect(await phone.put(a, 'Zmlyc3Q')).toEqual({ id: a, state: 'applied' })
    // The first answer stays.
    await writer.ackInbox([{ id: a, state: 'rejected', result: 'eA' }])
    expect((await phone.status([a]))[0]).toMatchObject({ state: 'applied', result: 'b2s' })
    expect(cloud.env.DB.count('inbox')).toBe(2)
  })

  it('answered items are removed after the TTL, pending ones stay', async () => {
    const { writer, phone, clock } = await ready()
    const done = newId()
    const waiting = newId()
    await phone.put(done, 'eA')
    await phone.put(waiting, 'eQ')
    await writer.ackInbox([{ id: done, state: 'applied', result: 'eg' }])
    clock.now += INBOX_DONE_TTL_MS + 1
    await phone.put(newId(), 'eg')
    const states = await phone.status([done, waiting])
    expect(states.map((s) => s.state)).toEqual(['unknown', 'pending'])
  })

  it('limits: item size, the number waiting, bad ids and bodies, ack and status sizes', async () => {
    const { cloud, read, phone, writer } = await ready()
    await expect(phone.put(newId(), 'x'.repeat(INBOX_ITEM_TEXT_MAX + 1))).rejects.toMatchObject({
      status: 413,
      code: 'too-large'
    })
    await expect(phone.put(newId(), 'not base64!')).rejects.toMatchObject({ code: 'bad-request' })
    expect((await raw(cloud, 'PUT', '/api/v1/inbox/short', read, 'eA')).status).toBe(404)
    expect((await raw(cloud, 'GET', inboxItemRoute(newId()), read)).status).toBe(405)
    await expect(phone.status(Array.from({ length: 51 }, newId))).rejects.toMatchObject({
      code: 'bad-request'
    })
    await expect(phone.status(['../etc'])).rejects.toMatchObject({ code: 'bad-request' })
    await expect(
      writer.ackInbox([{ id: newId(), state: 'applied', result: 'x'.repeat(4001) }])
    ).rejects.toMatchObject({ code: 'bad-request' })
    await expect(
      writer.ackInbox([{ id: newId(), state: 'pending' as 'applied', result: 'eA' }])
    ).rejects.toMatchObject({ code: 'bad-request' })
    const insert = cloud.env.DB.db.prepare(
      "INSERT INTO inbox (id, received_at, state, data, size) VALUES (?, 1, 'pending', 'eA', 2)"
    )
    for (let i = 0; i < INBOX_PENDING_MAX; i++) insert.run(newId())
    await expect(phone.put(newId(), 'eA')).rejects.toMatchObject({
      status: 409,
      code: 'inbox-full'
    })
    const first = await writer.pullInbox()
    expect(first.items).toHaveLength(25)
    expect(first.more).toBe(true)
  })

  it('a pull hands out about 2 MB at most, but always one item', async () => {
    const { phone, writer } = await ready()
    const big = 'x'.repeat(INBOX_ITEM_TEXT_MAX)
    for (let i = 0; i < 12; i++) await phone.put(newId(), big)
    const pulled = await writer.pullInbox()
    expect(pulled.items).toHaveLength(10)
    expect(pulled.more).toBe(true)
  })

  it('a wipe and a takeover remove the inbox', async () => {
    const { cloud, phone, writer } = await ready()
    await phone.put(newId(), 'eA')
    await writer.wipe()
    expect(cloud.env.DB.count('inbox')).toBe(0)
    const again = await ready()
    await again.phone.put(newId(), 'eA')
    await new PhoneWriter(again.cloud.fetch, ORIGIN, again.cloud.owner, OTHER).claim(true)
    expect(again.cloud.env.DB.count('inbox')).toBe(0)
  })
})
