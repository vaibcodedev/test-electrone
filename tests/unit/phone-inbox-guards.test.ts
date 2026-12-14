/**
 * Vault's intake for every operation type, through the real Worker and the real modules: a switched-off section
 * refuses it before anything is read or written; a record it names that is gone is refused with a reason (never
 * «Не вдалося додати»); the same item taken again changes the database once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sealInboxItem } from '@shared/domain/phone/inbox-crypto'
import { INBOX_ITEM_FORMAT, PHONE_OP_SECTION, type PhoneOpInput } from '@shared/domain/phone/ops'
import { PHONE_PROTOCOL } from '@shared/domain/phone/protocol'
import { PHONE_SECTION_LABEL } from '@shared/domain/phone/snapshot'
import { INTERNAL, INTERRUPTED, NEWER_PHONE } from '@main/services/phone/inbox/intake'
import { inboxSetup, newItemId, type InboxSetup } from './support/phone-inbox'
import { OP_SAMPLES, OP_TYPES } from './support/phone-op-samples'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

/** Rows of every table but the ledger and the search index: what an operation may have written. */
function rows(): number {
  const tables = s.v.db.sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%fts%' AND name NOT LIKE '__drizzle%' AND name != 'phone_inbox'"
    )
    .all() as { name: string }[]
  return tables.reduce(
    (n, t) =>
      n + (s.v.db.sqlite.prepare(`SELECT COUNT(*) AS n FROM "${t.name}"`).get() as { n: number }).n,
    0
  )
}

/** Sends one operation, takes the inbox and returns the ledger's answer. */
async function run(op: PhoneOpInput, id = newItemId()): Promise<{ state?: string; msg?: string }> {
  await s.send(op, id)
  await s.take()
  const row = s.ledger.get(id)
  return { state: row?.state, msg: row?.message ?? undefined }
}

describe('a switched-off section', () => {
  it.each(OP_TYPES)('%s: refused with the section named, nothing written', async (t) => {
    const section = PHONE_OP_SECTION[t]
    s.sections.splice(s.sections.indexOf(section), 1)
    const before = rows()
    const out = await run(OP_SAMPLES[t])
    expect(out.state).toBe('rejected')
    expect(out.msg).toContain(`«${PHONE_SECTION_LABEL[section]}» не надсилається`)
    expect(rows()).toBe(before)
  })
})

/** Operations that name a record by id (the samples' ids name nothing in a fresh database). */
const NAMING = OP_TYPES.filter((t) =>
  ['id', 'templateId', 'run', 'debtId', 'planId'].some((k) => k in OP_SAMPLES[t])
)

describe('a record that is gone', () => {
  it.each(NAMING)('%s: refused with a reason, nothing written', async (t) => {
    const before = rows()
    const out = await run(OP_SAMPLES[t])
    expect(out.state).toBe('rejected')
    expect(out.msg).toBeTruthy()
    expect(out.msg).not.toBe(INTERNAL)
    expect(rows()).toBe(before)
  })

  it('a withdrawal from a platform that is gone, a project of a client that is gone', async () => {
    const w = await run({ ...OP_SAMPLES['withdrawal.create'], platformId: 'gone' })
    const p = await run({ ...OP_SAMPLES['project.create'], clientId: 'gone' })
    for (const out of [w, p]) {
      expect(out.state).toBe('rejected')
      expect(out.msg).not.toBe(INTERNAL)
    }
  })
})

/** Operations that make a record on their own: no record they name has to be there. */
const SELF_CONTAINED = OP_TYPES.filter((t) => !NAMING.includes(t) && !t.endsWith('.update'))

describe('the same item twice', () => {
  it.each(SELF_CONTAINED)('%s: applied once, however often it comes', async (t) => {
    const id = newItemId()
    const before = rows()
    const first = await run(OP_SAMPLES[t], id)
    expect(first.state).toBe('applied')
    const made = rows() - before
    expect(made).toBeGreaterThan(0)
    // The phone sends it again (no answer reached it); the Worker hands it out again.
    await s.send(OP_SAMPLES[t], id)
    s.cloud.env.DB.db
      .prepare("UPDATE inbox SET state = 'pending', data = 'eA' WHERE id = ?")
      .run(id)
    await s.take()
    await s.take()
    expect(rows() - before).toBe(made)
    expect((await s.answer(id))?.state).toBe('applied')
    expect(s.ledger.get(id)?.message).not.toBe(INTERRUPTED)
  })
})

describe('an item of a newer protocol', () => {
  it('is refused with «оновіть Vault», not as a broken record', async () => {
    const id = newItemId()
    const item = {
      format: INBOX_ITEM_FORMAT,
      protocol: PHONE_PROTOCOL + 1,
      id,
      createdAt: s.clock.now,
      op: OP_SAMPLES['idea.create']
    }
    await s.phone.put(id, await sealInboxItem(id, JSON.stringify(item), s.key))
    const before = rows()
    await s.take()
    expect(s.ledger.get(id)).toMatchObject({ state: 'rejected', message: NEWER_PHONE })
    expect(rows()).toBe(before)
  })
})
