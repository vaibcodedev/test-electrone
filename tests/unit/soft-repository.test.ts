/** SoftRepository and the search index on a real database: drafts, paging, trash and search together. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BookmarksApi } from '@shared/api'
import { KnowledgeModule } from '@main/domains/knowledge'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

/** Bookmarks: the one type with drafts (the knowledge module is not part of the test Vault). */
function bookmarksApi(): BookmarksApi {
  const knowledge = new KnowledgeModule(v.m)
  for (const d of knowledge.descriptors) v.registry.register(d)
  return knowledge.bookmarksApi()
}

const found = (text: string): string[] => v.search.query({ text }).map((h) => `${h.type}:${h.id}`)

describe('SoftRepository', () => {
  // Only bookmarks keep drafts (the stubs of the phone and the extension); every other type is created from a typed
  // title, so the same name twice is two records.
  it('«+ Створити» with an untouched bookmark draft open reuses it', async () => {
    const bm = bookmarksApi()
    const a = await bm.create({ title: 'Нова закладка', url: '' })
    const b = await bm.create({ title: 'Нова закладка', url: '' })
    expect(b.id).toBe(a.id)
    const q1 = await v.api.jobs.createQuestion({ question: 'Нове питання' })
    const q2 = await v.api.jobs.createQuestion({ question: 'Нове питання' })
    expect(q2.id).not.toBe(q1.id)
  })

  it('checklists, components and boards are never reused: each is created from its title', async () => {
    const c1 = await v.api.checklists.create({ title: 'Новий чек-лист', kind: 'template' })
    const c2 = await v.api.checklists.create({ title: 'Новий чек-лист', kind: 'template' })
    expect(c2.id).not.toBe(c1.id)
    const u1 = await v.api.components.create({ title: 'Новий компонент', code: '' })
    const u2 = await v.api.components.create({ title: 'Новий компонент', code: '' })
    expect(u2.id).not.toBe(u1.id)
    const m1 = await v.api.moodboards.create({ title: 'Нова добірка' })
    expect(v.trash.discardDraft({ type: 'moodboard', id: m1.id })).toBe(false)
  })

  it('a draft reused by «+ Створити» survives the late discard of the editor that left it', async () => {
    const bm = bookmarksApi()
    vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000 })
    const a = await bm.create({ title: 'Нова закладка', url: '' })
    vi.setSystemTime(1_000_100)
    const openedAt = Date.now() // the first editor shows A
    vi.setSystemTime(1_000_500) // Esc, then N: the same draft again
    const b = await bm.create({ title: 'Нова закладка', url: '' })
    vi.setSystemTime(1_001_300) // the first editor's discard fires
    vi.useRealTimers()
    expect(b.id).toBe(a.id)
    expect(v.trash.discardDraft({ type: 'bookmark', id: a.id }, openedAt)).toBe(false)
    expect(await bm.get(a.id)).not.toBeNull()
    // Left without a reuse in between, the draft still goes.
    expect(v.trash.discardDraft({ type: 'bookmark', id: a.id }, Date.now())).toBe(true)
  })

  it('pages never repeat or skip rows stamped in the same millisecond', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    for (let i = 0; i < 7; i++) await v.api.projects.create({ title: `P${i}` })
    vi.useRealTimers()
    const pages = [0, 3, 6].map((offset) =>
      v.crm.projectRepo.listWhere([], undefined, 3, offset).map((p) => p.id)
    )
    const all = v.crm.projectRepo.listWhere([]).map((p) => p.id)
    expect(pages.flat()).toEqual(all)
    expect(new Set(pages.flat()).size).toBe(7)
  })

  it('a board in the trash takes its cards out of search; restore brings them back', async () => {
    const board = await v.api.boards.create({ title: 'Дошка' })
    const col = v.boards.columns(board.id)[0]
    const card = await v.api.cards.create({
      boardId: board.id,
      columnId: col.id,
      title: 'Кракозябра'
    })
    expect(found('кракозябра')).toContain(`card:${card.id}`)
    await v.api.boards.remove(board.id)
    expect(found('кракозябра')).toEqual([])
    v.trash.restore({ type: 'board', id: board.id })
    expect(found('кракозябра')).toContain(`card:${card.id}`)
  })

  it('rebuild indexes every live record once', async () => {
    await v.api.boards.create({ title: 'Перебудова' })
    v.search.rebuild()
    v.search.rebuild()
    expect(found('перебудова')).toHaveLength(1)
  })
})
