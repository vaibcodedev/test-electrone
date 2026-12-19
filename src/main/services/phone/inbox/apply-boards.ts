/**
 * Cards from the phone, through the boards module as the board page writes them: a new card at the end of its column,
 * a change by the version the phone saw (its fields, its repeat rule, its tags by name), a move to the end of another
 * column of its board (into «Готово» — done, a repeating card gets its next one, as a drop there does), a sub-task
 * ticked or added. Nothing is deleted.
 */
import { PALETTE } from '@shared/colors'
import type { CardDetails } from '@shared/domain/boards'
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { guardTexts, RECORD_GONE, sameVersion } from './edit-guard'
import { fields, made, patchOf, type Applied, type ApplyContext } from './types'

export const COLUMN_GONE =
  'Такої колонки на дошці вже немає — оновіть копію на телефоні й повторіть'
export const BOARD_GONE = 'Дошки вже немає або її заархівовано — оновіть копію на телефоні'
export const CARD_MOVED =
  'Картку вже перенесли на комп’ютері — оновіть копію на телефоні й повторіть'
export const SUBTASK_GONE = 'Такої підзадачі вже немає — можливо, її видалено на комп’ютері'

/** The board's columns, if it is live and not archived; null — gone. */
async function columnsOf(
  ctx: ApplyContext,
  boardId: string
): Promise<{ id: string; title: string }[] | null> {
  const details = await ctx.api.boards.details(boardId)
  return details && !details.board.archived ? details.columns : null
}

export async function createCard(
  ctx: ApplyContext,
  op: PhoneOpOf<'card.create'>
): Promise<Applied> {
  const columns = await columnsOf(ctx, op.boardId)
  if (!columns) throw new UserError(BOARD_GONE)
  if (!columns.some((c) => c.id === op.columnId)) throw new UserError(COLUMN_GONE)
  return made('card', (await ctx.api.cards.create(fields(op))).id)
}

/**
 * Tag ids for names, as the tag picker makes them: an existing tag of that name (any case — `create` hands it back),
 * otherwise a new one in the next colour of the palette. One name once.
 */
async function tagIdsOf(ctx: ApplyContext, names: readonly string[]): Promise<string[]> {
  const unique = [...new Map(names.map((n) => [n.trim().toLowerCase(), n.trim()])).values()]
  if (!unique.length) return []
  let count = (await ctx.api.tags.list()).length
  const ids: string[] = []
  for (const name of unique)
    ids.push((await ctx.api.tags.create({ name, color: PALETTE[count++ % PALETTE.length] })).id)
  return ids
}

export async function editCard(ctx: ApplyContext, op: PhoneOpOf<'card.update'>): Promise<Applied> {
  const a = ctx.api.cards
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  const { tags, ...patch } = await guardTexts(ctx, patchOf(op), current)
  const tagIds = tags === undefined ? undefined : await tagIdsOf(ctx, tags)
  await a.update({ id: op.id, patch: tagIds === undefined ? patch : { ...patch, tagIds } })
  return made('card', op.id)
}

/** Already in that column — nothing to do (said so); moved elsewhere on the computer since — refused. */
export async function moveCard(ctx: ApplyContext, op: PhoneOpOf<'card.move'>): Promise<Applied> {
  const card = await ctx.api.cards.get(op.id)
  if (!card) throw new UserError(RECORD_GONE)
  const columns = await columnsOf(ctx, card.boardId)
  if (!columns) throw new UserError(BOARD_GONE)
  const target = columns.find((c) => c.id === op.columnId)
  if (!target) throw new UserError(COLUMN_GONE)
  if (card.columnId === op.columnId)
    return made('card', op.id, `Картка вже в колонці «${target.title}»`)
  if (card.columnId !== op.fromColumnId) throw new UserError(CARD_MOVED)
  await ctx.api.cards.update({ id: op.id, patch: { columnId: op.columnId } })
  return made('card', op.id)
}

/** The card, if it is live on a live board. */
async function liveCard(ctx: ApplyContext, id: string): Promise<CardDetails> {
  const card = await ctx.api.cards.get(id)
  if (!card) throw new UserError(RECORD_GONE)
  if (!(await columnsOf(ctx, card.boardId))) throw new UserError(BOARD_GONE)
  return card
}

/** A sub-task as the phone has it: ticked or not (already so — nothing to do). */
export async function tickCard(ctx: ApplyContext, op: PhoneOpOf<'card.tick'>): Promise<Applied> {
  const card = await liveCard(ctx, op.id)
  const check = card.checklist.find((c) => c.id === op.check)
  if (!check) throw new UserError(SUBTASK_GONE)
  if (check.done !== op.done) await ctx.api.cards.updateCheck({ id: check.id, done: op.done })
  return made('cardCheck', check.id)
}

/** A new sub-task at the end of the card's list, as «Додати підзадачу» on the computer. */
export async function addSubtask(
  ctx: ApplyContext,
  op: PhoneOpOf<'card.subtask'>
): Promise<Applied> {
  await liveCard(ctx, op.id)
  return made('cardCheck', (await ctx.api.cards.addCheck({ cardId: op.id, text: op.text })).id)
}
