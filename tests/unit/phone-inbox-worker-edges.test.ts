/**
 * The Worker's inbox at its edges: a retry is answered even when the inbox is full, an answered item no longer holds
 * the sealed text, answers for nothing change nothing, and a phone whose token Vault replaced («Від’єднати»,
 * «Перехопити») can no longer add or ask.
 */
import { describe, expect, it } from 'vitest'
import { PhoneWriter } from '@shared/domain/phone/client'
import { sha256 } from '@shared/domain/phone/crypto'
import { randomBytes, randomToken, toBase64Url } from '@shared/domain/phone/encoding'
import { PhoneInboxClient } from '@shared/domain/phone/inbox-client'
import { INBOX_PENDING_MAX, INBOX_PULL_MAX, ROUTES } from '@shared/domain/phone/protocol'
import { handle } from '../../cloud/src/worker'
import { fakeCloud, ORIGIN, type FakeCloud } from './support/phone'

const INSTALL = 'AAAAAAAAAAAAAAAAAAAAAA'
const OTHER = 'BBBBBBBBBBBBBBBBBBBBBB'
const newId = (): string => toBase64Url(randomBytes(16))

async function ready(): Promise<{
  cloud: FakeCloud
  writer: PhoneWriter
  phone: PhoneInboxClient
}> {
  const cloud = fakeCloud(() => 1_000_000)
  const writer = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, INSTALL)
  const read = randomToken()
  await writer.claim(false)
  await writer.setReader(await sha256(read))
  return { cloud, writer, phone: new PhoneInboxClient(cloud.fetch, { url: ORIGIN, read }) }
}

const fill = (cloud: FakeCloud, n: number): void => {
  const insert = cloud.env.DB.db.prepare(
    "INSERT INTO inbox (id, received_at, state, data, size) VALUES (?, 1, 'pending', 'eA', 2)"
  )
  for (let i = 0; i < n; i++) insert.run(newId())
}

/** An answer as sent straight to the Worker (the client never sends an empty list). */
const ack = (cloud: FakeCloud, items: unknown[]): Promise<Response> =>
  handle(
    new Request(`${ORIGIN}${ROUTES.inboxAck}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${cloud.owner}` },
      body: JSON.stringify({ installId: INSTALL, items })
    }),
    cloud.env
  )

describe('the inbox at its edges', () => {
  it('a retry of an item it has is answered with its state even when the inbox is full', async () => {
    const { cloud, phone } = await ready()
    const id = newId()
    await phone.put(id, 'eA')
    fill(cloud, INBOX_PENDING_MAX - 1)
    await expect(phone.put(newId(), 'eA')).rejects.toMatchObject({ code: 'inbox-full' })
    expect(await phone.put(id, 'eA')).toEqual({ id, state: 'pending' })
  })

  it('one place is free again once Vault answers an item', async () => {
    const { cloud, phone, writer } = await ready()
    fill(cloud, INBOX_PENDING_MAX)
    const [first] = (await writer.pullInbox()).items
    await writer.ackInbox([{ id: first.id, state: 'applied', result: 'eA' }])
    const id = newId()
    expect(await phone.put(id, 'eA')).toEqual({ id, state: 'pending' })
    await expect(phone.put(newId(), 'eA')).rejects.toMatchObject({ code: 'inbox-full' })
  })

  it('an answered item keeps the answer only, not what the phone sealed', async () => {
    const { cloud, phone, writer } = await ready()
    const id = newId()
    await phone.put(id, 'c2VhbGVk')
    await writer.ackInbox([{ id, state: 'rejected', result: 'bm8' }])
    expect(cloud.env.DB.db.prepare('SELECT data, size FROM inbox WHERE id = ?').get(id)).toEqual({
      data: null,
      size: 0
    })
  })

  it('answers for items it never had change nothing; an empty or too long list is refused', async () => {
    const { cloud, writer } = await ready()
    await writer.ackInbox([{ id: newId(), state: 'applied', result: 'eA' }])
    expect(cloud.env.DB.count('inbox')).toBe(0)
    expect((await ack(cloud, [])).status).toBe(400)
    const many = Array.from({ length: INBOX_PULL_MAX + 1 }, () => ({
      id: newId(),
      state: 'applied' as const,
      result: 'eA'
    }))
    await expect(writer.ackInbox(many)).rejects.toMatchObject({ code: 'bad-request' })
  })

  it('an answer that is not base64 is refused before anything is stored', async () => {
    const { cloud, phone } = await ready()
    const id = newId()
    await phone.put(id, 'eA')
    const res = await ack(cloud, [{ id, state: 'applied', result: '<b>' }])
    expect(res.status).toBe(400)
    expect((await phone.status([id]))[0].state).toBe('pending')
  })

  it('a new reader («Від’єднати»): the old phone gets 401 on adding and on asking', async () => {
    const { writer, phone } = await ready()
    const id = newId()
    await phone.put(id, 'eA')
    await writer.setReader(await sha256(randomToken()))
    await expect(phone.put(newId(), 'eA')).rejects.toMatchObject({ status: 401 })
    await expect(phone.status([id])).rejects.toMatchObject({ status: 401 })
  })

  it('«Перехопити» by another copy of Vault: the old phone gets 401, the old writer cannot pull', async () => {
    const { cloud, writer, phone } = await ready()
    await phone.put(newId(), 'eA')
    await new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, OTHER).claim(true)
    await expect(phone.put(newId(), 'eA')).rejects.toMatchObject({ status: 401 })
    await expect(writer.pullInbox()).rejects.toMatchObject({ status: 409 })
    expect(cloud.env.DB.count('inbox')).toBe(0)
  })
})
