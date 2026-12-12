/**
 * The phone's outbox against the real Worker and Vault's intake: queued offline, sent in order, applied once even when
 * an answer is lost on the way, refused ones kept with the reason, checklist ticks joining a start that waits; what
 * stops sending (no key, an old storage, a disconnected phone, a full inbox).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PhoneFetch } from '@shared/domain/phone/client'
import { PhoneOutbox } from '@shared/domain/phone/outbox'
import { MemoryOutboxStorage } from '@shared/domain/phone/outbox-types'
import { INBOX_PENDING_MAX } from '@shared/domain/phone/protocol'
import { ORIGIN } from './support/phone'
import { inboxSetup, newItemId, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
let storage: MemoryOutboxStorage
let box: PhoneOutbox
/** The phone's own fetch: can lose answers after the Worker took the request. */
const net = { loseAnswer: false, oldWorker: false }

beforeEach(async () => {
  s = await inboxSetup()
  storage = new MemoryOutboxStorage()
  net.loseAnswer = false
  net.oldWorker = false
  const fetchFn: PhoneFetch = async (url, init) => {
    if (net.oldWorker && new URL(url).pathname.startsWith('/api/v1/inbox/'))
      // A Worker before the inbox takes these for owner routes: 401 to the read token.
      return { status: 401, text: async () => '{"error":"unauthorized"}' }
    const res = await s.cloud.fetch(url, init)
    if (net.loseAnswer) throw new TypeError('connection reset')
    return res
  }
  const read = (s.phone as unknown as { pairing: { read: string } }).pairing.read
  box = new PhoneOutbox(storage, fetchFn, { url: ORIGIN, read }, () => s.clock.now)
  await box.load()
})
afterEach(() => s.close())

const ideas = (): number =>
  (s.v.db.sqlite.prepare('SELECT COUNT(*) AS n FROM ideas').get() as { n: number }).n

/** The phone app's storage with Web Locks: one change at a time across the copies of the app. */
class LockedStorage extends MemoryOutboxStorage {
  private chain: Promise<unknown> = Promise.resolve()
  exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn)
    this.chain = next.catch(() => undefined)
    return next
  }
}

describe('the outbox', () => {
  it('an entry this version no longer takes is set aside for the person, never sent nor dropped', async () => {
    const good = await box.add({ type: 'idea.create', title: 'Добра' })
    const odd = {
      ...good,
      id: 'odd-entry-id-000000001',
      op: { type: 'idea.create', title: 7 } as unknown as typeof good.op
    }
    storage.entries = [odd, good, null as unknown as typeof good]
    const again = new PhoneOutbox(storage, s.cloud.fetch, { url: ORIGIN, read: '' })
    await again.load()
    expect(again.entries().map((e) => e.id)).toEqual([good.id])
    expect(storage.aside.map((e) => e.id)).toEqual([odd.id])
    expect(storage.entries.map((e) => e.id)).toEqual([good.id])
  })

  it('queues offline, sends when back, and hands back what Vault made', async () => {
    s.cloud.offline = true
    const entry = await box.add({ type: 'idea.create', title: 'У метро' })
    expect(await box.flush(s.key)).toMatchObject({ sent: 0, problem: 'offline' })
    expect(storage.entries).toMatchObject([{ id: entry.id, state: 'queued' }])
    s.cloud.offline = false
    expect(await box.flush(s.key)).toMatchObject({ sent: 1, problem: null })
    expect(box.entries()[0].state).toBe('sent')
    await s.take()
    const done = await box.flush(s.key)
    expect(done.applied).toHaveLength(1)
    expect(done.applied[0].ref).toMatchObject({ type: 'idea' })
    expect(box.entries()).toEqual([])
  })

  it('an answer lost on the way: sent again under the same id, one record', async () => {
    await box.add({ type: 'idea.create', title: 'Одна' })
    net.loseAnswer = true
    expect((await box.flush(s.key)).problem).toBe('offline')
    net.loseAnswer = false
    await box.flush(s.key)
    await s.take()
    await box.flush(s.key)
    expect(ideas()).toBe(1)
    expect(box.entries()).toEqual([])
  })

  it('a refused entry stays with Vault’s reason until dismissed', async () => {
    s.sections.splice(s.sections.indexOf('ideas'), 1)
    const entry = await box.add({ type: 'idea.create', title: 'Ні' })
    await box.flush(s.key)
    await s.take()
    const out = await box.flush(s.key)
    expect(out.rejected).toMatchObject([{ id: entry.id, message: expect.stringMatching(/Ідеї/) }])
    expect(box.entries()).toMatchObject([{ state: 'rejected' }])
    await box.dismiss(entry.id)
    expect(storage.entries).toEqual([])
  })

  it('the forms’ values are checked on the phone already', async () => {
    await expect(box.add({ type: 'idea.create', title: '' })).rejects.toThrow()
    await expect(box.add({ type: 'bookmark.create', url: 'javascript:alert(1)' })).rejects.toThrow()
    expect(box.entries()).toEqual([])
  })

  it('ticks join a start that waits; later ones go on their own; the run ends ticked', async () => {
    const t = await s.v.api.checklists.importTemplate({
      title: 'Реліз',
      sections: [{ title: '', items: ['A', 'B', 'C'] }]
    })
    const items = (await s.v.api.checklists.get(t.id))?.items.map((i) => i.id) ?? []
    const start = await box.add({ type: 'checklist.start', templateId: t.id, title: 'Реліз 2' })
    await box.tick({ startOp: start.id }, items[0], true)
    expect(box.entries()).toHaveLength(1)
    await box.flush(s.key)
    await box.tick({ startOp: start.id }, items[2], true)
    expect(box.entries()).toHaveLength(2)
    await box.flush(s.key)
    await s.take()
    const out = await box.flush(s.key)
    const run = out.applied.find((a) => a.entry.id === start.id)?.ref
    expect(run?.type).toBe('checklist')
    expect((await s.v.api.checklists.get(run?.id ?? ''))?.items.map((i) => i.done)).toEqual([
      true,
      false,
      true
    ])
  })

  it('what stops sending: no key yet, an old storage, a full inbox, a disconnected phone', async () => {
    await box.add({ type: 'note.create', title: 'N' })
    expect((await box.flush(undefined)).problem).toBe('unsupported')
    net.oldWorker = true
    expect((await box.flush(s.key)).problem).toBe('outdated')
    net.oldWorker = false
    const insert = s.cloud.env.DB.db.prepare(
      "INSERT INTO inbox (id, received_at, state, data, size) VALUES (?, 1, 'pending', 'eA', 2)"
    )
    for (let i = 0; i < INBOX_PENDING_MAX; i++) insert.run(newItemId())
    expect((await box.flush(s.key)).problem).toBe('full')
    s.cloud.env.DB.db.prepare("DELETE FROM meta WHERE key = 'reader'").run()
    expect((await box.flush(s.key)).problem).toBe('disconnected')
    expect(box.entries()).toMatchObject([{ state: 'queued' }])
  })

  it('no key: «unsupported» only while something waits, not for refused entries alone', async () => {
    const empty = new MemoryOutboxStorage()
    empty.entries = [
      {
        id: newItemId(),
        op: { type: 'note.create', title: 'N' } as never,
        createdAt: 1,
        state: 'rejected',
        message: 'Не додано'
      }
    ]
    const refusedOnly = new PhoneOutbox(empty, s.cloud.fetch, { url: ORIGIN, read: 'x' })
    await refusedOnly.load()
    expect((await refusedOnly.flush(undefined)).problem).toBeNull()
  })

  it('two copies of the app on one phone never write over each other’s entries', async () => {
    const shared = new LockedStorage()
    const read = (s.phone as unknown as { pairing: { read: string } }).pairing.read
    const copy = (): PhoneOutbox =>
      new PhoneOutbox(shared, s.cloud.fetch, { url: ORIGIN, read }, () => s.clock.now)
    const tab = copy()
    const app = copy()
    await Promise.all([tab.load(), app.load()])
    await Promise.all([
      tab.add({ type: 'idea.create', title: 'З вкладки' }),
      app.add({ type: 'idea.create', title: 'Із застосунку' })
    ])
    const titles = (): string[] =>
      shared.entries.map((e) => (e.op as { title: string }).title).sort()
    expect(titles()).toEqual(['З вкладки', 'Із застосунку'].sort())
    // One copy sends both; the other one, still showing them queued, sends nothing twice and learns the answers.
    expect((await app.flush(s.key)).sent).toBe(2)
    await tab.add({ type: 'idea.create', title: 'Ще одна' })
    expect(titles()).toEqual(['З вкладки', 'Із застосунку', 'Ще одна'].sort())
    await s.take()
    const out = await tab.flush(s.key)
    expect(out.sent).toBe(1)
    expect(out.applied).toHaveLength(2)
    await s.take()
    await app.flush(s.key)
    expect(ideas()).toBe(3)
    expect(shared.entries).toEqual([])
  })

  it('keeps entries across restarts; drops kept ones that no longer pass the schema', async () => {
    await box.add({ type: 'word.create', term: 'deploy' })
    storage.entries.push({ ...storage.entries[0], id: newItemId(), op: { type: 'gone' } as never })
    const again = new PhoneOutbox(storage, s.cloud.fetch, { url: ORIGIN, read: 'x' })
    await again.load()
    expect(again.entries().map((e) => e.op.type)).toEqual(['word.create'])
  })
})
