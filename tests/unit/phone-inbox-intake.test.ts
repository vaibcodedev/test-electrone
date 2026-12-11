/**
 * Vault's intake of the inbox: an item is applied once however often it arrives (a retry, a lost answer, the Worker
 * handing it out again), an interrupted one is refused and never repeated; everything from the phone is checked —
 * another key, another id, unknown operations, bad links, switched-off sections — and the phone reads why.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PhoneHttpError } from '@shared/domain/phone/client'
import { newDataKey } from '@shared/domain/phone/crypto'
import { deriveInboxKey, sealInboxItem } from '@shared/domain/phone/inbox-crypto'
import { INBOX_ITEM_FORMAT } from '@shared/domain/phone/ops'
import { INTERRUPTED, NEWER_PHONE, UNREADABLE } from '@main/services/phone/inbox/intake'
import { inboxSetup, newItemId, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

const ideaCount = (): number =>
  (s.v.db.sqlite.prepare('SELECT COUNT(*) AS n FROM ideas').get() as { n: number }).n

describe('applied once', () => {
  it('a retried send, a second cycle and a lost answer never make a second record', async () => {
    const id = await s.send({ type: 'idea.create', title: 'Одна' })
    await s.send({ type: 'idea.create', title: 'Одна' }, id)
    // The answer never reaches the Worker: the item is handed out again next time.
    const ack = vi.spyOn(s.writer, 'ackInbox').mockRejectedValueOnce(new Error('offline'))
    await expect(s.take()).rejects.toThrow('offline')
    ack.mockRestore()
    expect(ideaCount()).toBe(1)
    expect((await s.writer.pullInbox()).items.map((i) => i.id)).toEqual([id])
    const out = await s.take()
    expect(out.applied).toBe(0)
    expect(ideaCount()).toBe(1)
    expect(await s.answer(id)).toMatchObject({ state: 'applied', message: null })
    await s.take()
    expect(ideaCount()).toBe(1)
  })

  it('the Worker hands an answered item out again: answered from the ledger, not applied', async () => {
    const id = await s.send({ type: 'idea.create', title: 'Одна' })
    await s.take()
    s.cloud.env.DB.db
      .prepare("UPDATE inbox SET state = 'pending', data = 'eA' WHERE id = ?")
      .run(id)
    await s.take()
    expect(ideaCount()).toBe(1)
    expect((await s.phone.status([id]))[0].state).toBe('applied')
  })

  it('an item Vault stopped in the middle of is refused, never repeated', async () => {
    const id = await s.send({ type: 'idea.create', title: 'Перервана' })
    s.ledger.claim(id, 'idea.create', s.clock.now)
    await s.take()
    expect(ideaCount()).toBe(0)
    expect(await s.answer(id)).toMatchObject({ state: 'rejected', message: INTERRUPTED })
  })

  it('made, but the ledger could not note it: never «Не вдалося додати», never made twice', async () => {
    const id = await s.send({ type: 'idea.create', title: 'Зроблена' })
    const finish = s.ledger.finish.bind(s.ledger)
    const spy = vi.spyOn(s.ledger, 'finish').mockImplementation((...args) => {
      if (args[2] === 'applied') throw new Error('SQLITE_FULL')
      finish(...args)
    })
    const out = await s.take()
    spy.mockRestore()
    expect(out).toMatchObject({ applied: 1, rejected: 0, changed: ['idea'] })
    expect(ideaCount()).toBe(1)
    expect(s.ledger.get(id)?.state).toBe('applying')
    // Handed out again: «перевірте, чи він з’явився», not applied a second time.
    await s.take()
    expect(ideaCount()).toBe(1)
    expect(await s.answer(id)).toMatchObject({ state: 'rejected', message: INTERRUPTED })
  })

  it('applies in the order the phone sent; reports the counts and the changed types', async () => {
    await s.send({ type: 'idea.create', title: 'A' })
    await s.send({ type: 'note.create', title: 'B' })
    await s.send({ type: 'idea.create', title: '' })
    const out = await s.take()
    expect(out).toMatchObject({ applied: 2, rejected: 1 })
    expect(out.changed.sort()).toEqual(['idea', 'note'])
    expect(s.ledger.counts()).toMatchObject({ applied: 2, rejected: 1, lastAt: s.clock.now })
  })
})

describe('answers', () => {
  it('a batch of answers the Worker refuses goes one by one; one that never passes holds nothing up', async () => {
    const a = await s.send({ type: 'idea.create', title: 'A' })
    const b = await s.send({ type: 'idea.create', title: 'B' })
    const real = s.writer.ackInbox.bind(s.writer)
    const ack = vi.spyOn(s.writer, 'ackInbox').mockImplementation(async (items) => {
      if (items.length > 1 || items[0].id === a) throw new PhoneHttpError(400, 'bad-request')
      return real(items)
    })
    const out = await s.take()
    ack.mockRestore()
    expect(out.applied).toBe(2)
    expect(await s.answer(b)).toMatchObject({ state: 'applied' })
    expect(s.ledger.unacked(10)).toEqual([])
    expect(ideaCount()).toBe(2)
  })
})

describe('untrusted input', () => {
  it('sealed with another key (an old pairing): refused, nothing made', async () => {
    const other = await deriveInboxKey(newDataKey())
    const id = await s.send({ type: 'idea.create', title: 'X' }, newItemId(), other)
    await s.take()
    expect(ideaCount()).toBe(0)
    expect(await s.answer(id)).toMatchObject({ state: 'rejected', message: UNREADABLE })
    // Answered, it is not kept: junk sent with a leaked read token does not pile up.
    expect(s.ledger.get(id)).toBeNull()
  })

  it('an item sealed for one id and sent under another is unreadable', async () => {
    const id = newItemId()
    const body = {
      format: INBOX_ITEM_FORMAT,
      protocol: 1,
      id,
      createdAt: 1,
      op: { type: 'idea.create', title: 'X' }
    }
    const other = newItemId()
    await s.phone.put(other, await sealInboxItem(id, JSON.stringify(body), s.key))
    await s.take()
    expect((await s.answer(other))?.message).toBe(UNREADABLE)
    // Sealed for its own id but claiming another inside: refused too.
    const inner = newItemId()
    await s.phone.put(inner, await sealInboxItem(inner, JSON.stringify(body), s.key))
    await s.take()
    expect(s.ledger.get(inner)?.state).toBe('rejected')
    expect(ideaCount()).toBe(0)
  })

  it('an operation from a newer phone app, bad fields, links that are not http(s)', async () => {
    const newer = await s.send({ type: 'idea.archive', id: 'x' } as never)
    const empty = await s.send({ type: 'idea.create', title: '   ' })
    const link = await s.send({ type: 'library.create', name: 'x', docsUrl: 'javascript:alert(1)' })
    const file = await s.send({ type: 'bookmark.create', url: 'file:///C:/Windows/win.ini' })
    const extra = await s.send({ type: 'idea.create', title: 'Мітки', tagIds: ['t1'] } as never)
    await s.take()
    expect(s.ledger.get(newer)?.message).toBe(NEWER_PHONE)
    expect(s.ledger.get(empty)?.state).toBe('rejected')
    expect(s.ledger.get(link)?.message).toMatch(/http/)
    expect(s.ledger.get(file)?.message).toMatch(/http/)
    // Unknown fields are dropped: no tags from the phone.
    const made = await s.ideas.api().get(s.ledger.get(extra)?.ref?.id ?? '')
    expect(made?.tags).toEqual([])
  })

  it('a switched-off section takes nothing; the phone reads why', async () => {
    s.sections.splice(s.sections.indexOf('debts'), 1)
    const id = await s.send({ type: 'debt.create', title: 'Банк', startBalance: 1, startAt: 1 })
    await s.take()
    expect(s.v.db.sqlite.prepare('SELECT COUNT(*) AS n FROM debts').get()).toEqual({ n: 0 })
    expect((await s.answer(id))?.message).toMatch(/«Борги» не надсилається/)
  })

  it('records named by id that are gone are refused with a reason', async () => {
    const a = await s.send({ type: 'project.create', title: 'P', clientId: 'gone' })
    const b = await s.send({ type: 'client.create', name: 'C', platformId: 'gone' })
    const c = await s.send({ type: 'plan.contribute', planId: 'gone', amount: 1, at: 1 })
    const d = await s.send({ type: 'debt.repay', debtId: 'gone', amount: 1, at: 1 })
    await s.take()
    for (const id of [a, b, c, d]) expect(s.ledger.get(id)?.message).toMatch(/не знайдено/)
  })
})
