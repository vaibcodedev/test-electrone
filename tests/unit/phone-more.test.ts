/**
 * The sections the phone got later (Проблеми, Календар, Дошки, Вакансії, Фриланс) on a real database: what the snapshot
 * carries and what it never does, adding and changing from the phone through the modules (once, the version the phone
 * saw), and how the phone shows it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PHONE_SECTIONS,
  type PhoneSection,
  type PhoneSnapshot
} from '@shared/domain/phone/snapshot'
import { phoneOpSchema, type PhoneOpInput } from '@shared/domain/phone/ops'
import type { PhoneSources } from '@main/services/phone/sources'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import { buildOp, FORMS, type FormContext } from '../../src/mobile/model/forms'
import { filterSection, NO_FILTERS } from '../../src/mobile/model/filters'
import { sectionView } from '../../src/mobile/model/sections'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

async function snapshotOf(
  sections: readonly PhoneSection[] = PHONE_SECTIONS
): Promise<PhoneSnapshot> {
  return buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    sections,
    s.clock.now,
    't',
    { key: s.key, sections: [...sections], platforms: [], edits: true }
  )
}

/** Sends and takes; the ledger row's state and message. */
async function run(
  op: PhoneOpInput,
  id?: string
): Promise<{ state?: string; message?: string | null }> {
  const sent = await s.send(op, id)
  await s.take()
  const row = s.ledger.get(sent)
  return { state: row?.state, message: row?.message }
}

const count = (table: string): number =>
  (s.v.db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n

/** A later write gets a later `updatedAt`. */
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 5))

describe('Проблеми', () => {
  it('carries the problem and its solution, never its local project; the trash stays home', async () => {
    const api = s.knowledge.problemsApi()
    const dev = await s.v.api.devProjects.create({ name: 'Секретний-сервер', path: s.v.dir })
    await api.create({
      title: 'Hover на телефоні',
      solution: '`@media (hover: hover)`',
      context: 'iOS Safari',
      resolved: true,
      projectId: dev.id
    })
    const gone = await api.create({ title: 'Стара проблема' })
    await api.remove(gone.id)
    const snap = await snapshotOf(['problems'])
    const json = JSON.stringify(snap)
    expect(snap.sections.problems).toHaveLength(1)
    expect(snap.sections.problems?.[0]).toMatchObject({
      title: 'Hover на телефоні',
      context: 'iOS Safari',
      resolved: true
    })
    for (const leak of [dev.id, 'Секретний-сервер', 'projectId', 'Стара проблема'])
      expect(json).not.toContain(leak)
  })

  it('written down on the phone once; changed by the version it saw', async () => {
    const op: PhoneOpInput = { type: 'problem.create', title: 'Порт зайнятий', solution: 'kill' }
    const id = await s.send(op)
    await s.send(op, id)
    await s.take()
    await s.take()
    expect(count('problems')).toBe(1)
    const [made] = await s.knowledge.problemsApi().list()
    expect(made).toMatchObject({ title: 'Порт зайнятий', solution: 'kill', resolved: true })

    await tick()
    expect(
      await run({
        type: 'problem.update',
        id: made.id,
        baseUpdatedAt: made.updatedAt,
        cause: 'Другий Vault'
      })
    ).toEqual({ state: 'applied', message: null })
    // The phone still has the first version: refused, nothing overwritten.
    expect(
      await run({ type: 'problem.update', id: made.id, baseUpdatedAt: made.updatedAt, title: 'x' })
    ).toEqual({ state: 'rejected', message: EDITED_LATER })
    expect(await s.knowledge.problemsApi().get(made.id)).toMatchObject({
      title: 'Порт зайнятий',
      cause: 'Другий Vault'
    })
  })

  it('the quick form: a written solution makes it solved; the filter of the page', async () => {
    const api = s.knowledge.problemsApi()
    await api.create({ title: 'Відкрита', resolved: false })
    await api.create({ title: 'Вирішена', solution: 'так', resolved: true })
    const snapshot = await snapshotOf()
    const ctx: FormContext = { snapshot, now: s.clock.now }
    const spec = FORMS['problem.create']
    const draft = spec.derive!('solution', { ...spec.initial(ctx), title: 'Н', solution: 'к' }, ctx)
    expect(buildOp(spec, ctx, draft)).toMatchObject({ resolved: true, solution: 'к' })

    const full = sectionView('problems', snapshot.sections)!
    expect(full.count).toBe(2)
    const open = filterSection('problems', full, snapshot.sections, {
      ...NO_FILTERS,
      values: { state: 'open' }
    })
    expect(open?.view.groups.flatMap((g) => g.entries.map((e) => e.title))).toEqual(['Відкрита'])
  })
})

describe('Календар', () => {
  const HOUR = 3_600_000
  const DAY = 24 * HOUR

  it('the next 30 days: own events with their repeat, debts only with Борги, nothing of accesses', async () => {
    const now = s.clock.now
    const events = s.v.api.events
    // As container.ts wires it: debts and plans put their dates on the calendar.
    s.v.calendar.addFeedProvider((from, to) => s.fin.calendarFeed(from, to))
    const call = await events.create({ title: 'Дзвінок', startAt: now + HOUR, remindMinutes: 30 })
    await events.create({ title: 'Стендап', startAt: now + 2 * HOUR, recurrence: 'daily' })
    await events.create({ title: 'Через рік', startAt: now + 365 * DAY })
    await s.fin.debts.api().create({
      title: 'Кредитка Таємна',
      startBalance: 1000,
      startAt: now - DAY,
      dueAt: now + 5 * DAY
    })
    const snap = await snapshotOf(['calendar'])
    const cal = snap.sections.calendar!
    expect(cal.events.map((e) => e.title).sort()).toEqual(['Дзвінок', 'Стендап'])
    expect(cal.items.filter((i) => i.title === 'Стендап').length).toBeGreaterThanOrEqual(30)
    expect(cal.events.find((e) => e.id === call.id)?.remindMinutes).toBe(30)
    expect(JSON.stringify(cal)).not.toContain('Кредитка Таємна')
    expect(JSON.stringify(cal)).not.toContain('Через рік')
    const withDebts = await snapshotOf(['calendar', 'debts'])
    expect(withDebts.sections.calendar?.items.some((i) => i.source === 'finance')).toBe(true)
  })

  it('grouped by day from the phone’s today; an event opens with its reminder as words', async () => {
    const now = s.clock.now
    await s.v.api.events.create({ title: 'Сьогодні', startAt: now + HOUR })
    await s.v.api.events.create({ title: 'Завтра', startAt: now + DAY, allDay: true })
    await s.v.api.events.create({ title: 'Пізніше', startAt: now + 10 * DAY })
    const snap = await snapshotOf(['calendar'])
    const { calendarGroups } = await import('../../src/mobile/model/calendar')
    const groups = calendarGroups(snap.sections.calendar!, now)
    const titles = (id: string): string[] =>
      groups.groups.find((g) => g.id === id)?.entries.map((e) => e.title) ?? []
    expect(titles('today')).toEqual(['Сьогодні'])
    expect(titles('tomorrow')).toEqual(['Завтра'])
    expect(titles('later')).toEqual(['Пізніше'])
    const today = groups.groups[0].entries[0]
    expect(today.key).toMatch(/^ev-/)
    expect(JSON.stringify(today.blocks)).toContain('За 15 хвилин')
    // A day later the phone no longer shows what has passed.
    const next = calendarGroups(snap.sections.calendar!, now + 2 * DAY)
    expect(next.groups.flatMap((g) => g.entries.map((e) => e.title))).toEqual(['Пізніше'])
  })

  it('added and changed on the phone; the end may not come before the start', async () => {
    const now = s.clock.now
    expect(
      await run({ type: 'event.create', title: 'Лікар', startAt: now + DAY, remindMinutes: 60 })
    ).toEqual({ state: 'applied', message: null })
    const [made] = await s.v.api.events.list()
    expect(made).toMatchObject({ title: 'Лікар', remindMinutes: 60, recurrence: 'none' })
    await tick()
    expect(
      await run({ type: 'event.update', id: made.id, baseUpdatedAt: made.updatedAt, endAt: now })
    ).toMatchObject({ state: 'rejected' })
    expect(
      await run({
        type: 'event.update',
        id: made.id,
        baseUpdatedAt: made.updatedAt,
        startAt: now + 2 * DAY
      })
    ).toEqual({ state: 'applied', message: null })
    expect((await s.v.api.events.get(made.id))?.startAt).toBe(now + 2 * DAY)
    // The form refuses an end before the start before it is sent.
    const snapshot = await snapshotOf(['calendar'])
    const ctx: FormContext = { snapshot, now }
    const op = buildOp(FORMS['event.create'], ctx, {
      ...FORMS['event.create'].initial(ctx),
      title: 'x',
      endAt: now - DAY
    })
    expect(phoneOpSchema.safeParse(op).success).toBe(false)
  })
})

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
