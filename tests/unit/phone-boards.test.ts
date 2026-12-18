/**
 * «Дошки» on the phone, on a real database: live boards with their columns and cards (the archive and the trash stay
 * home); a card added, changed and moved from the phone once, by what the phone saw; a moved card shown at once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { phoneOpSchema } from '@shared/domain/phone/ops'
import { buildOp, FORMS, type FormContext } from '../../src/mobile/model/forms'
import { sectionView } from '../../src/mobile/model/sections'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'
import { moreHelpers, tick } from './support/phone-more'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())
const { snapshotOf, run } = moreHelpers(() => s)

describe('Дошки', () => {
  /** A board with the default columns (the first is open, «Готово» is done). */
  async function board(title = 'Робота'): Promise<{ id: string; todo: string; done: string }> {
    const b = await s.v.api.boards.create({ title })
    const cols = s.v.boards.columns(b.id)
    return { id: b.id, todo: cols[0].id, done: cols.find((c) => c.isDone)!.id }
  }

  it('live boards with their columns and cards; archived and trashed ones stay home', async () => {
    const work = await board()
    await s.v.api.cards.create({ boardId: work.id, columnId: work.todo, title: 'Зробити' })
    const gone = await s.v.api.cards.create({
      boardId: work.id,
      columnId: work.todo,
      title: 'Видалена'
    })
    await s.v.api.cards.remove(gone.id)
    const old = await board('Архівна дошка')
    await s.v.api.cards.create({ boardId: old.id, columnId: old.todo, title: 'Стара картка' })
    await s.v.api.boards.update({ id: old.id, patch: { archived: true } })
    const snap = await snapshotOf(['boards'])
    const json = JSON.stringify(snap)
    expect(snap.sections.boards?.boards.map((b) => b.title)).toEqual(['Робота'])
    expect(snap.sections.boards?.cards.map((c) => c.title)).toEqual(['Зробити'])
    for (const leak of ['Видалена', 'Архівна дошка', 'Стара картка'])
      expect(json).not.toContain(leak)
  })

  it('a card added to a column, changed, moved into «Готово» (done) — each once', async () => {
    const work = await board()
    expect(
      await run({ type: 'card.create', boardId: work.id, columnId: work.todo, title: 'Реліз' })
    ).toEqual({ state: 'applied', message: null })
    const [made] = (await s.v.api.boards.details(work.id))!.cards
    await tick()
    expect(
      await run({
        type: 'card.update',
        id: made.id,
        baseUpdatedAt: made.updatedAt,
        priority: 'high'
      })
    ).toEqual({ state: 'applied', message: null })
    const move = {
      type: 'card.move',
      id: made.id,
      fromColumnId: work.todo,
      columnId: work.done
    } as const
    const id = await s.send(move)
    await s.send(move, id)
    await s.take()
    const after = await s.v.api.cards.get(made.id)
    expect(after).toMatchObject({ columnId: work.done, priority: 'high' })
    expect(after?.completedAt).not.toBeNull()
    // Again, as from a phone with an older copy: already there — said so, nothing else.
    expect(await run(move)).toEqual({
      state: 'applied',
      message: 'Картка вже в колонці «Готово»'
    })
    // Moved on the computer meanwhile: the phone's move is refused.
    const other = s.v.boards.columns(work.id).find((c) => c.id !== work.todo && c.id !== work.done)!
    expect(
      await run({ type: 'card.move', id: made.id, fromColumnId: work.todo, columnId: other.id })
    ).toMatchObject({ state: 'rejected' })
    // A column of another board, a board in the archive: refused.
    const elsewhere = await board('Інша')
    expect(
      await run({ type: 'card.create', boardId: work.id, columnId: elsewhere.todo, title: 'x' })
    ).toMatchObject({ state: 'rejected' })
  })

  it('on the phone: «Виконано» opens the move with «Готово» chosen; the moved card shows there at once', async () => {
    const work = await board()
    const c = await s.v.api.cards.create({ boardId: work.id, columnId: work.todo, title: 'Тест' })
    const snapshot = await snapshotOf(['boards'])
    const { recordActions } = await import('../../src/mobile/model/record-actions')
    expect(recordActions('boards', c.id, snapshot).map((a) => a.label)).toEqual([
      'Виконано',
      'Перенести',
      'Редагувати'
    ])
    const ctx: FormContext = { snapshot, target: `${c.id}@done`, now: s.clock.now }
    const op = buildOp(FORMS['card.move'], ctx, FORMS['card.move'].initial(ctx))
    expect(op).toEqual({
      type: 'card.move',
      id: c.id,
      fromColumnId: work.todo,
      columnId: work.done
    })
    const { withPhoneMoves } = await import('../../src/mobile/model/boards')
    const entry = { id: 'e1', createdAt: 1, state: 'queued' as const, message: null, op }
    const shown = withPhoneMoves(snapshot, {
      entries: [{ ...entry, op: phoneOpSchema.parse(op) }],
      recent: []
    })
    expect(shown.sections.boards?.cards[0].columnId).toBe(work.done)
    const view = sectionView('boards', shown.sections)!
    expect(view.groups.find((g) => g.id.endsWith(work.done))?.entries[0].marks?.[0].text).toBe(
      'Виконано'
    )
  })
})
