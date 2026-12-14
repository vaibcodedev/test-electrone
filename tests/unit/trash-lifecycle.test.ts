/**
 * The trash over time and across records on a real database: 30 days, files going with the record, what comes back
 * with a restored board, and records whose delete asks nothing (checklist run, local project) — no question then.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { eq } from 'drizzle-orm'
import { boards, cards, timeRecords } from '@main/db/schema'
import { newId, now } from '@main/core/util'
import { TRASH_TTL_MS } from '@main/services/trash-service'
import { trashImpactText } from '@/lib/format/delete-impact'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

const DAY = 86_400_000
const board = async (title = 'Спринт'): Promise<{ id: string; col: string }> => {
  const b = await v.api.boards.create({ title })
  return { id: b.id, col: (await v.api.boards.details(b.id))!.columns[0].id }
}

/** Moves the moment of deletion into the past (the trash lists by deletedAt). */
function agedBy(table: typeof boards | typeof cards, id: string, days: number): void {
  v.db.orm
    .update(table)
    .set({ deletedAt: now() - days * DAY })
    .where(eq(table.id, id))
    .run()
}

async function attachFile(type: 'board' | 'card', id: string): Promise<string> {
  const source = join(mkdtempSync(join(tmpdir(), 'vault-att-')), 'a.txt')
  writeFileSync(source, 'hello')
  const a = await v.m.attachments.add({ type, id }, { kind: 'path', path: source })
  return join(v.dir, 'files', a.path)
}

describe('30 days', () => {
  it('a record deleted more than 30 days ago goes for good, a fresher one stays', async () => {
    const old = await board('Давня')
    const fresh = await board('Свіжа')
    await v.api.boards.remove(old.id)
    await v.api.boards.remove(fresh.id)
    agedBy(boards, old.id, TRASH_TTL_MS / DAY + 1)
    agedBy(boards, fresh.id, TRASH_TTL_MS / DAY - 1)
    expect(v.trash.purgeExpired()).toBe(1)
    expect(v.trash.list().map((i) => i.id)).toEqual([fresh.id])
  })

  it('purgeAt of an item is 30 days after it was deleted', async () => {
    const b = await board()
    await v.api.boards.remove(b.id)
    const [item] = v.trash.list()
    expect(item.purgeAt - item.deletedAt).toBe(TRASH_TTL_MS)
  })

  it('an expired board takes its cards, their time and files along', async () => {
    const b = await board()
    const card = await v.api.cards.create({ boardId: b.id, columnId: b.col, title: 'А' })
    const file = await attachFile('card', card.id)
    v.db.orm
      .insert(timeRecords)
      .values({
        id: newId(),
        entityType: 'card',
        entityId: card.id,
        startedAt: now() - 7_200_000,
        endedAt: now() - 3_600_000,
        minutes: 60,
        createdAt: now()
      })
      .run()
    expect(existsSync(file)).toBe(true)
    await v.api.boards.remove(b.id)
    agedBy(boards, b.id, 31)
    v.trash.purgeExpired()
    expect(v.db.orm.select().from(cards).all()).toEqual([])
    expect(v.db.orm.select().from(timeRecords).all()).toEqual([])
    expect(existsSync(file)).toBe(false)
  })
})

describe('files go with the record only when it is purged', () => {
  it('a record in the trash keeps its file, «Видалити назавжди» removes it', async () => {
    const b = await board()
    const file = await attachFile('board', b.id)
    await v.api.boards.remove(b.id)
    expect(existsSync(file)).toBe(true)
    v.trash.purge({ type: 'board', id: b.id })
    expect(existsSync(file)).toBe(false)
  })
})

describe('what a restored board brings back', () => {
  it('its cards, but not the one that was in the trash on its own', async () => {
    const b = await board()
    await v.api.cards.create({ boardId: b.id, columnId: b.col, title: 'Лишилась' })
    const gone = await v.api.cards.create({ boardId: b.id, columnId: b.col, title: 'Видалена' })
    await v.api.cards.remove(gone.id)
    await v.api.boards.remove(b.id)
    v.trash.restore({ type: 'board', id: b.id })
    const titles = (await v.api.boards.details(b.id))!.cards.map((c) => c.title)
    expect(titles).toEqual(['Лишилась'])
    expect(v.trash.list().map((i) => i.id)).toEqual([gone.id])
  })

  it('the card of a board in the trash cannot be restored on its own', async () => {
    const b = await board()
    const c = await v.api.cards.create({ boardId: b.id, columnId: b.col, title: 'А' })
    await v.api.cards.remove(c.id)
    await v.api.boards.remove(b.id)
    expect(() => v.trash.restore({ type: 'card', id: c.id })).toThrow(/Спершу відновіть дошку/)
  })
})

describe('records whose delete asks nothing', () => {
  it('a checklist run and a local project have nothing attached: no question', async () => {
    const tpl = await v.api.checklists.create({ title: 'Шаблон' })
    await v.api.checklists.addItem({ checklistId: tpl.id, text: 'Крок' })
    const run = await v.api.checklists.instantiate({ templateId: tpl.id, title: 'Запуск' })
    const project = await v.api.devProjects.create({
      name: 'Лендінг',
      path: mkdtempSync(join(tmpdir(), 'vault-dp-'))
    })
    expect(v.trash.impact({ type: 'checklist', id: run.id })).toEqual([])
    expect(trashImpactText('checklist', v.trash.impact({ type: 'checklist', id: run.id }))).toBe('')
    expect(v.trash.impact({ type: 'devProject', id: project.id })).toEqual([])
  })

  it('time kept on a local project is counted', async () => {
    const project = await v.api.devProjects.create({
      name: 'Лендінг',
      path: mkdtempSync(join(tmpdir(), 'vault-dp-'))
    })
    v.db.orm
      .insert(timeRecords)
      .values({
        id: newId(),
        entityType: 'devProject',
        entityId: project.id,
        startedAt: now() - 7_200_000,
        endedAt: now() - 3_600_000,
        minutes: 60,
        createdAt: now()
      })
      .run()
    expect(v.trash.impact({ type: 'devProject', id: project.id })).toEqual([
      { kind: 'time', count: 1 }
    ])
  })

  it('a card alone counts its files', async () => {
    const b = await board()
    const c = await v.api.cards.create({ boardId: b.id, columnId: b.col, title: 'А' })
    await attachFile('card', c.id)
    expect(v.trash.impact({ type: 'card', id: c.id })).toEqual([{ kind: 'file', count: 1 }])
  })
})
