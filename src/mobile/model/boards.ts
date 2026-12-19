/**
 * «Дошки» on the phone: the cards of every live board, column by column in the board's order («Дошка · Колонка»; the
 * filter «Дошка» leaves one board with its column names). A card opens with its sub-tasks, ticked here as on the
 * computer. A card moved here shows in its new column at once, a sub-task ticked here — ticked.
 */
import { PRIORITY_LABEL } from '@/domains/boards/model/labels'
import { repeatText } from '@/domains/boards/model/repeat'
import { fmtDay } from '@/lib/format/format'
import { cardRepeatSchema, type CardRepeat } from '@shared/domain/boards'
import type { PhoneOpOf, PhoneSnapshot, SectionData } from '@shared/domain/phone'
import { entry, facts, labelOf, markdown, preview } from './helpers'
import type { OutboxSnapshotView } from './pending'
import type { Group, Mark, Tone } from './types'

type Boards = SectionData<'boards'>
export type Card = Boards['cards'][number]
type Column = Boards['columns'][number]

const PRIORITY_TONE: Record<string, Tone> = {
  low: 'soft',
  medium: 'info',
  high: 'warn',
  urgent: 'destructive'
}

/** The card's repeat rule as the desktop's; null — none, or the copy of an older Vault (only «repeats»). */
export function repeatRule(c: Card): CardRepeat | null {
  const parsed = cardRepeatSchema.safeParse(c.repeat ?? null)
  return parsed.success ? parsed.data : null
}

/** The group of a board's column. */
export const columnGroupId = (boardId: string, columnId: string): string => `${boardId}:${columnId}`

/** A board's «Готово» column a card goes to when it is done (the first one, as the board shows them). */
export const doneColumnOf = (data: Boards, boardId: string): Column | undefined =>
  data.columns.find((c) => c.boardId === boardId && c.isDone)

function cardMarks(c: Card, done: boolean, now: number): Mark[] {
  const overdue = !done && c.dueAt !== null && c.dueAt < now
  return [
    ...(done ? [{ text: 'Виконано', tone: 'success' as const }] : []),
    ...(c.priority !== 'none' && !done
      ? [{ text: labelOf(PRIORITY_LABEL, c.priority), tone: PRIORITY_TONE[c.priority] ?? 'soft' }]
      : []),
    ...(c.dueAt !== null && !done
      ? [
          {
            text: `До ${fmtDay(c.dueAt)}`,
            tone: overdue ? ('destructive' as const) : ('outline' as const)
          }
        ]
      : [])
  ]
}

/** «Щотижня: пн, ср»; an older Vault's copy says only that it repeats. */
function repeatLine(c: Card): string {
  const rule = repeatRule(c)
  if (rule) return repeatText(rule)
  return c.repeats ? 'Так' : ''
}

function cardEntry(c: Card, board: string, column: Column, now: number): Group['entries'][number] {
  const progress =
    c.checklistTotal > 0
      ? {
          done: c.checklistDone,
          total: c.checklistTotal,
          label: `Підзадачі ${c.checklistDone} з ${c.checklistTotal}`
        }
      : undefined
  return entry({
    key: c.id,
    title: c.title,
    hint: preview(c.description),
    marks: cardMarks(c, column.isDone, now),
    tags: c.tags,
    progress,
    updatedAt: c.updatedAt,
    blocks: [
      ...facts([
        { label: 'Дошка', value: board },
        { label: 'Колонка', value: column.title },
        { label: 'Дедлайн', value: c.dueAt === null ? '' : fmtDay(c.dueAt) },
        {
          label: 'Пріоритет',
          value: c.priority === 'none' ? '' : labelOf(PRIORITY_LABEL, c.priority)
        },
        { label: 'Повторюється', value: repeatLine(c) }
      ]),
      ...(progress ? [{ type: 'progress' as const, progress }] : []),
      ...(c.checks?.length
        ? [
            {
              type: 'checklist' as const,
              items: c.checks.map((k) => ({ ...k, hint: '', section: '' })),
              tick: { card: c.id }
            }
          ]
        : []),
      ...markdown(c.description, 'Опис')
    ]
  })
}

/** Every board's columns in order, each with its cards. */
export function boardGroups(data: Boards, now = Date.now()): Group[] {
  const titles = new Map(data.boards.map((b) => [b.id, b.title]))
  return data.columns
    .filter((col) => titles.has(col.boardId))
    .sort(
      (a, b) =>
        data.boards.findIndex((x) => x.id === a.boardId) -
        data.boards.findIndex((x) => x.id === b.boardId)
    )
    .map((col) => ({
      id: columnGroupId(col.boardId, col.id),
      title: `${titles.get(col.boardId)} · ${col.title}`,
      entries: data.cards
        .filter((c) => c.columnId === col.id)
        .map((c) => cardEntry(c, titles.get(col.boardId) ?? '', col, now))
    }))
}

type Move = PhoneOpOf<'card.move'>

/** Moves still with the phone or just applied (not refused), oldest first. */
function movesOf(view: OutboxSnapshotView): Move[] {
  const ops = [
    ...view.recent.map((a) => a.entry.op),
    ...view.entries.filter((e) => e.state !== 'rejected').map((e) => e.op)
  ]
  return ops.filter((op): op is Move => op.type === 'card.move')
}

/** The snapshot with the cards moved here at the end of their new columns (until Vault's copy has them there). */
export function withPhoneMoves(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const boards = snapshot.sections.boards
  const moves = boards ? movesOf(view) : []
  if (!boards || !moves.length) return snapshot
  const to = new Map(moves.map((m) => [m.id, m.columnId]))
  const known = new Set(boards.columns.map((c) => c.id))
  const moved = (c: Card): boolean => {
    const column = to.get(c.id)
    return !!column && known.has(column) && column !== c.columnId
  }
  // At the end of its new column, as a drop there puts it.
  const cards = [
    ...boards.cards.filter((c) => !moved(c)),
    ...boards.cards.filter(moved).map((c) => ({ ...c, columnId: to.get(c.id)! }))
  ]
  return { ...snapshot, sections: { ...snapshot.sections, boards: { ...boards, cards } } }
}

type Tick = PhoneOpOf<'card.tick'>

/** Ticks of sub-tasks still with the phone or just applied (not refused), oldest first. */
function ticksOf(view: OutboxSnapshotView): Tick[] {
  const ops = [
    ...view.recent.map((a) => a.entry.op),
    ...view.entries.filter((e) => e.state !== 'rejected').map((e) => e.op)
  ]
  return ops.filter((op): op is Tick => op.type === 'card.tick')
}

/** The snapshot with the sub-tasks ticked here as ticked (the last tick of one wins), the cards' counts with them. */
export function withCardTicks(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const boards = snapshot.sections.boards
  const ticks = boards ? ticksOf(view) : []
  if (!boards || !ticks.length) return snapshot
  const done = new Map(ticks.map((t) => [`${t.id}:${t.check}`, t.done]))
  const cards = boards.cards.map((c) => {
    if (!c.checks?.some((k) => done.has(`${c.id}:${k.id}`))) return c
    const checks = c.checks.map((k) => ({ ...k, done: done.get(`${c.id}:${k.id}`) ?? k.done }))
    return { ...c, checks, checklistDone: checks.filter((k) => k.done).length }
  })
  return { ...snapshot, sections: { ...snapshot.sections, boards: { ...boards, cards } } }
}
