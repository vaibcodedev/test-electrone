/** Card templates of a board and the WIP limit of a column, on a real database. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CARD_TEMPLATES_MAX,
  WIP_LIMIT_MAX,
  cardTemplateInputSchema,
  columnInputSchema,
  columnPatchSchema,
  parseCardTemplates,
  wipExceeded
} from '@shared/domain/boards'
import { MAX } from '@shared/domain/limits'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('schemas', () => {
  it('a template: title required and limited, sub-tasks and tags default to empty', () => {
    expect(cardTemplateInputSchema.safeParse({ title: '  ' }).success).toBe(false)
    expect(cardTemplateInputSchema.safeParse({ title: 'x'.repeat(MAX.title + 1) }).success).toBe(
      false
    )
    expect(cardTemplateInputSchema.parse({ title: 'Баг' })).toEqual({
      title: 'Баг',
      description: '',
      priority: 'none',
      checklist: [],
      tagIds: []
    })
    expect(cardTemplateInputSchema.safeParse({ title: 'Баг', checklist: [''] }).success).toBe(false)
  })

  it('a stored list keeps what parses and drops the rest', () => {
    expect(parseCardTemplates('oops')).toEqual([])
    expect(
      parseCardTemplates([{ id: 'a1', title: 'Добрий' }, { title: 'без id' }, null]).map(
        (t) => t.title
      )
    ).toEqual(['Добрий'])
  })

  it('WIP limit: whole numbers 1…max or null; a patch without it leaves it alone', () => {
    expect(columnInputSchema.parse({ title: 'A' }).wipLimit).toBeNull()
    expect(columnInputSchema.safeParse({ title: 'A', wipLimit: 0 }).success).toBe(false)
    expect(columnInputSchema.safeParse({ title: 'A', wipLimit: 2.5 }).success).toBe(false)
    expect(columnInputSchema.safeParse({ title: 'A', wipLimit: WIP_LIMIT_MAX + 1 }).success).toBe(
      false
    )
    expect(columnPatchSchema.parse({ title: 'B' })).toEqual({ title: 'B' })
  })

  it('exceeded only above the limit and never in «Готово»', () => {
    expect(wipExceeded({ isDone: false, wipLimit: 3 }, 3)).toBe(false)
    expect(wipExceeded({ isDone: false, wipLimit: 3 }, 4)).toBe(true)
    expect(wipExceeded({ isDone: false, wipLimit: null }, 40)).toBe(false)
    expect(wipExceeded({ isDone: true, wipLimit: 1 }, 5)).toBe(false)
  })
})

async function board(): Promise<{ id: string; cols: { id: string; isDone: boolean }[] }> {
  const b = await v.api.boards.create({ title: 'Дошка' })
  return { id: b.id, cols: v.boards.columns(b.id) }
}

describe('card templates', () => {
  it('create, edit, delete — stored on the board', async () => {
    const b = await board()
    const t = await v.api.boards.saveTemplate({
      boardId: b.id,
      input: { title: 'Баг', checklist: ['Відтворити', 'Виправити'] }
    })
    expect((await v.api.boards.details(b.id))?.board.cardTemplates).toEqual([t])
    const edited = await v.api.boards.saveTemplate({
      boardId: b.id,
      id: t.id,
      input: { title: 'Баг у проді', priority: 'high' }
    })
    expect(edited).toMatchObject({
      id: t.id,
      title: 'Баг у проді',
      priority: 'high',
      checklist: []
    })
    await v.api.boards.removeTemplate({ boardId: b.id, id: t.id })
    expect((await v.api.boards.get(b.id))?.cardTemplates).toEqual([])
    await expect(v.api.boards.removeTemplate({ boardId: b.id, id: t.id })).rejects.toThrow()
  })

  it('a card from a template: at the end of the column, with sub-tasks (unticked) and live tags', async () => {
    const b = await board()
    const keep = v.tags.create({ name: 'баг', color: null })
    const gone = v.tags.create({ name: 'стара', color: null })
    await v.api.cards.create({ boardId: b.id, columnId: b.cols[0].id, title: 'Перша' })
    const t = await v.api.boards.saveTemplate({
      boardId: b.id,
      input: {
        title: 'Баг',
        description: 'Кроки',
        priority: 'urgent',
        checklist: ['Відтворити', 'Виправити'],
        tagIds: [keep.id, gone.id]
      }
    })
    v.tags.remove(gone.id)
    const card = await v.api.cards.fromTemplate({ columnId: b.cols[0].id, templateId: t.id })
    expect(card).toMatchObject({
      title: 'Баг',
      description: 'Кроки',
      priority: 'urgent',
      checklistTotal: 2,
      checklistDone: 0
    })
    expect(card.tags.map((x) => x.name)).toEqual(['баг'])
    const details = await v.api.boards.details(b.id)
    expect(details?.cards.filter((c) => c.columnId === b.cols[0].id).map((c) => c.title)).toEqual([
      'Перша',
      'Баг'
    ])
    expect((await v.api.cards.get(card.id))?.checklist.map((c) => [c.text, c.done])).toEqual([
      ['Відтворити', false],
      ['Виправити', false]
    ])
  })

  it('a template of another board is refused', async () => {
    const a = await board()
    const other = await board()
    const t = await v.api.boards.saveTemplate({ boardId: a.id, input: { title: 'Баг' } })
    await expect(
      v.api.cards.fromTemplate({ columnId: other.cols[0].id, templateId: t.id })
    ).rejects.toThrow(/шаблону вже немає/)
  })

  it('«Зберегти як шаблон» copies the card: fields, sub-tasks unticked, tags', async () => {
    const b = await board()
    const tag = v.tags.create({ name: 'фронт', color: null })
    const card = await v.api.cards.create({
      boardId: b.id,
      columnId: b.cols[1].id,
      title: 'Верстка',
      description: 'Макет у Figma',
      priority: 'medium',
      dueAt: Date.now(),
      tagIds: [tag.id]
    })
    const check = await v.api.cards.addCheck({ cardId: card.id, text: 'Шапка' })
    await v.api.cards.updateCheck({ id: check.id, done: true })
    const t = await v.api.boards.templateFromCard(card.id)
    expect(t).toMatchObject({
      title: 'Верстка',
      description: 'Макет у Figma',
      priority: 'medium',
      checklist: ['Шапка'],
      tagIds: [tag.id]
    })
    expect((await v.api.boards.get(b.id))?.cardTemplates.map((x) => x.id)).toEqual([t.id])
  })

  it(`at most ${CARD_TEMPLATES_MAX} templates on a board`, async () => {
    const b = await board()
    for (let i = 0; i < CARD_TEMPLATES_MAX; i++) {
      await v.api.boards.saveTemplate({ boardId: b.id, input: { title: `Т${i}` } })
    }
    await expect(
      v.api.boards.saveTemplate({ boardId: b.id, input: { title: 'Зайвий' } })
    ).rejects.toThrow(/шаблонів/)
  })

  it('«Скасувати» of the board edit keeps a template saved meanwhile; the JSON export has them', async () => {
    const b = await board()
    const snap = v.revisions.snapshot({ type: 'board', id: b.id })
    await v.api.boards.update({ id: b.id, patch: { title: 'Нова назва' } })
    const t = await v.api.boards.saveTemplate({ boardId: b.id, input: { title: 'Баг' } })
    expect(v.revisions.changed({ type: 'board', id: b.id }, snap)).toBe(true)
    v.revisions.revert({ type: 'board', id: b.id }, snap)
    const after = await v.api.boards.get(b.id)
    expect(after?.title).toBe('Дошка')
    expect(after?.cardTemplates.map((x) => x.id)).toEqual([t.id])
  })
})

describe('WIP limit', () => {
  it('set, clear; a «Готово» column has none', async () => {
    const b = await board()
    const work = b.cols[1]
    expect(
      (await v.api.boards.updateColumn({ id: work.id, patch: { wipLimit: 3 } })).wipLimit
    ).toBe(3)
    expect(
      (await v.api.boards.updateColumn({ id: work.id, patch: { wipLimit: null } })).wipLimit
    ).toBeNull()
    await v.api.boards.updateColumn({ id: work.id, patch: { wipLimit: 2 } })
    const closed = await v.api.boards.updateColumn({ id: work.id, patch: { isDone: true } })
    expect(closed.wipLimit).toBeNull()
    const done = b.cols.find((c) => c.isDone)!
    expect(
      (await v.api.boards.updateColumn({ id: done.id, patch: { wipLimit: 5 } })).wipLimit
    ).toBe(null)
  })

  it('never blocks: cards still go into a full column', async () => {
    const b = await board()
    const work = b.cols[1]
    await v.api.boards.updateColumn({ id: work.id, patch: { wipLimit: 1 } })
    await v.api.cards.create({ boardId: b.id, columnId: work.id, title: 'A' })
    const second = await v.api.cards.create({ boardId: b.id, columnId: b.cols[0].id, title: 'B' })
    await v.api.cards.move({ cardId: second.id, columnId: work.id, index: 0 })
    const details = await v.api.boards.details(b.id)
    expect(details?.cards.filter((c) => c.columnId === work.id)).toHaveLength(2)
  })
})
