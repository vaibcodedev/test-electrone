/**
 * «Дошки» on the phone, on a real database: live boards with their columns and cards (the archive and the trash stay
 * home); a card added, changed and moved from the phone once, by what the phone saw; a moved card shown at once; its
 * sub-tasks ticked and added, its tags and repeat rule changed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { phoneOpSchema } from '@shared/domain/phone/ops'
import { RECORD_GONE } from '@main/services/phone/inbox/edit-guard'
import { SUBTASK_GONE } from '@main/services/phone/inbox/apply-boards'
import { EDIT_WAITS } from '../../src/mobile/model/forms/edit'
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
      'Підзадача',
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

  it('sub-tasks: sent with the card, ticked and added from the phone once; ticked here shows at once', async () => {
    const work = await board()
    const c = await s.v.api.cards.create({ boardId: work.id, columnId: work.todo, title: 'Реліз' })
    const first = await s.v.api.cards.addCheck({ cardId: c.id, text: 'Тести' })
    await s.v.api.cards.addCheck({ cardId: c.id, text: 'Версія' })
    const snapshot = await snapshotOf(['boards'])
    const card = snapshot.sections.boards!.cards[0]
    expect(card.checks).toEqual([
      { id: first.id, text: 'Тести', done: false },
      { id: expect.any(String), text: 'Версія', done: false }
    ])
    expect(card.repeat).toBeNull()
    const entry = sectionView('boards', snapshot.sections)!.groups[0].entries[0]
    expect(entry.blocks.find((b) => b.type === 'checklist')).toMatchObject({
      tick: { card: c.id },
      items: [{ id: first.id, text: 'Тести', done: false }, { text: 'Версія' }]
    })

    // A tick made here: the card shows it ticked, the count with it.
    const { withCardTicks } = await import('../../src/mobile/model/boards')
    const op = phoneOpSchema.parse({ type: 'card.tick', id: c.id, check: first.id, done: true })
    const shown = withCardTicks(snapshot, {
      entries: [{ id: 'e1', createdAt: 1, state: 'queued', message: null, op }],
      recent: []
    })
    expect(shown.sections.boards!.cards[0]).toMatchObject({
      checklistDone: 1,
      checks: [{ id: first.id, done: true }, { done: false }]
    })
    // …and «Редагувати» waits for it: the tick changes the card's version.
    const ctx: FormContext = {
      snapshot,
      target: c.id,
      now: s.clock.now,
      outbox: {
        entries: [{ id: 'e1', createdAt: 1, state: 'queued', message: null, op }],
        recent: []
      }
    }
    expect(FORMS['card.update'].unavailable?.(ctx)).toBe(EDIT_WAITS)

    const id = await s.send(op)
    await s.send(op, id)
    await s.take()
    await s.take()
    expect(s.ledger.get(id)?.state).toBe('applied')
    expect((await s.v.api.cards.get(c.id))?.checklistDone).toBe(1)
    // Ticked already (on the computer, or twice): nothing to do, still applied.
    expect(await run(op)).toEqual({ state: 'applied', message: null })

    const sub = FORMS['card.subtask']
    const subCtx: FormContext = { snapshot, target: c.id, now: s.clock.now }
    const add = buildOp(sub, subCtx, { text: 'Реліз-ноти' })
    expect(add).toEqual({ type: 'card.subtask', id: c.id, text: 'Реліз-ноти' })
    expect(await run(add)).toEqual({ state: 'applied', message: null })
    expect((await s.v.api.cards.get(c.id))?.checklist.map((k) => k.text)).toEqual([
      'Тести',
      'Версія',
      'Реліз-ноти'
    ])
    // A sub-task deleted on the computer, a card that is gone: refused.
    expect(await run({ type: 'card.tick', id: c.id, check: 'gone', done: true })).toEqual({
      state: 'rejected',
      message: SUBTASK_GONE
    })
    expect(await run({ type: 'card.subtask', id: 'gone', text: 'x' })).toEqual({
      state: 'rejected',
      message: RECORD_GONE
    })
  })

  it('«Редагувати»: tags by name (an existing one matched, a new one made) and the repeat rule', async () => {
    const work = await board()
    const c = await s.v.api.cards.create({ boardId: work.id, columnId: work.todo, title: 'Звіт' })
    const own = s.v.tags.create({ name: 'Робота' })
    await s.v.api.cards.update({ id: c.id, patch: { tagIds: [own.id] } })
    const snapshot = await snapshotOf(['boards'])
    const spec = FORMS['card.update']
    const ctx: FormContext = { snapshot, target: c.id, now: s.clock.now }
    const start = spec.initial(ctx)
    expect(start).toMatchObject({ tags: 'Робота', repeatFreq: 'none' })
    const op = buildOp(spec, ctx, {
      ...start,
      tags: 'робота, Терміново',
      repeatFreq: 'weekly',
      repeatDays: '1,3'
    })
    expect(op).toEqual({
      type: 'card.update',
      id: c.id,
      baseUpdatedAt: snapshot.sections.boards!.cards[0].updatedAt,
      tags: ['робота', 'Терміново'],
      repeat: { freq: 'weekly', days: [1, 3] }
    })
    expect(await run(op)).toEqual({ state: 'applied', message: null })
    const after = await s.v.api.cards.get(c.id)
    expect(after?.tags.map((t) => t.name).sort()).toEqual(['Робота', 'Терміново'])
    expect(after?.repeat).toEqual({ freq: 'weekly', days: [1, 3] })
    // The days alone changed: the rule goes whole.
    const next = await snapshotOf(['boards'])
    expect(next.sections.boards!.cards[0].repeat).toEqual({ freq: 'weekly', days: [1, 3] })
    const nextCtx: FormContext = { snapshot: next, target: c.id, now: s.clock.now }
    const days = buildOp(spec, nextCtx, { ...spec.initial(nextCtx), repeatDays: '5' })
    expect(days).toMatchObject({ repeat: { freq: 'weekly', days: [5] } })
    expect(days).not.toHaveProperty('tags')
    // «Ні» — no repeat any more.
    const off = buildOp(spec, nextCtx, { ...spec.initial(nextCtx), repeatFreq: 'none' })
    expect(await run(off)).toEqual({ state: 'applied', message: null })
    expect((await s.v.api.cards.get(c.id))?.repeat).toBeNull()
  })
})
