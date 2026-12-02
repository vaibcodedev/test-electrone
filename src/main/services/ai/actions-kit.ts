/** What every action definition is made of: the context, facts for the card, places and edits. */

import type { EntityRef } from '@shared/domain/common'
import { parseLocalWhen, type AiActionOf, type AiActionType } from '@shared/domain/ai-actions'
import type { EventInput } from '@shared/domain/calendar'
import { ENTITY_META, type EntityType } from '@shared/entity-types'
import { UserError } from '../../core/util'
import type { AiActionDeps, AiBoardsLookup, Applied } from './actions'

/** Short facts only (board, date, kind): the content itself is previewed from the action by the renderer. */
const FACT_CHARS = 300

export const fact = (label: string, value: string): { label: string; value: string }[] =>
  value.trim() ? [{ label, value: value.trim().slice(0, FACT_CHARS) }] : []

const lower = (s: string): string => s.toLocaleLowerCase('uk').trim()

/** By id, then the exact title, then a title that contains the name (any case). */
function pick<T extends { id: string; title: string }>(list: T[], name: string): T | undefined {
  const n = lower(name)
  if (!n) return undefined
  return (
    list.find((x) => x.id === name) ??
    list.find((x) => lower(x.title) === n) ??
    list.find((x) => lower(x.title).includes(n) || n.includes(lower(x.title)))
  )
}

type Ctx = { deps: AiActionDeps; target: EntityRef | null }

export interface ActionDef<K extends AiActionType> {
  /** Facts for the card and why it can't be applied; label and title are added by the runner. */
  prepare?(
    a: AiActionOf<K>,
    ctx: Ctx
  ): { fields?: { label: string; value: string }[]; problem?: string }
  apply(a: AiActionOf<K>, ctx: Ctx): Promise<Applied>
}

export const created = (type: EntityType, id: string, title: string): Applied => ({
  ref: { type, id },
  title,
  kind: 'create',
  before: null
})

/** Where a new card goes: the named board and column, or the latest board and its first column. */
export function cardPlace(
  a: AiActionOf<'create_card'>,
  boards: AiBoardsLookup
): {
  board: { id: string; title: string }
  column: { id: string; title: string }
  note: string | null
} | null {
  const list = boards.list()
  if (!list.length) return null
  const named = pick(list, a.board)
  const board = named ?? list[0]
  const columns = boards.columns(board.id)
  if (!columns.length) return null
  const column = pick(columns, a.column) ?? columns[0]
  const note =
    a.board && !named ? `Дошки «${a.board}» немає — картка піде на «${board.title}»` : null
  return { board, column, note }
}

/** An edit of the open record: what it changes, or why it can't. */
export function editTarget(
  ctx: Ctx,
  needsText: boolean
): { ref: EntityRef; title: string } | { problem: string } {
  if (!ctx.target)
    return { problem: 'Відкрийте запис і спитайте ще раз — тоді ШІ зможе його змінити' }
  const title = ctx.deps.records.title(ctx.target)
  if (title === null) return { problem: 'Цього запису вже немає або він у кошику' }
  if (needsText && !ctx.deps.records.canAppend(ctx.target))
    return { problem: `До запису типу «${ENTITY_META[ctx.target.type].label}» текст не додати` }
  return { ref: ctx.target, title }
}

export async function applyEdit(
  ctx: Ctx,
  needsText: boolean,
  write: (ref: EntityRef) => void
): Promise<Applied> {
  const t = editTarget(ctx, needsText)
  if ('problem' in t) throw new UserError(t.problem)
  const before = ctx.deps.records.snapshot(t.ref)
  write(t.ref)
  return { ref: t.ref, title: t.title, kind: 'edit', before }
}

export function eventInput(a: AiActionOf<'create_event'>): EventInput | null {
  const start = parseLocalWhen(a.start)
  if (!start) return null
  const end = a.end ? parseLocalWhen(a.end) : null
  return {
    title: a.title,
    description: a.description,
    startAt: start.at,
    endAt: end && end.at > start.at && !start.allDay ? end.at : null,
    allDay: start.allDay
  }
}

export const NO_BOARD = 'Спершу створіть дошку — картці нікуди піти'

export const BAD_DATE = 'ШІ вказав дату, якої немає в календарі — змініть її або спитайте ще раз'

/** «Дошка» column names: the last one is where finished cards go. */
export const DONE_COLUMN = /готов|зроблен|done|закрит/i
