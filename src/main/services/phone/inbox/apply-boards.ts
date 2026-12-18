/**
 * Cards from the phone, through the boards module as the board page writes them: a new card at the end of its column,
 * a change by the version the phone saw, a move to the end of another column of its board (into «Готово» — done, a
 * repeating card gets its next one, as a drop there does). Nothing is deleted.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { guardTexts, RECORD_GONE, sameVersion } from './edit-guard'
import { fields, made, patchOf, type Applied, type ApplyContext } from './types'

export const COLUMN_GONE =
  'Такої колонки на дошці вже немає — оновіть копію на телефоні й повторіть'
export const BOARD_GONE = 'Дошки вже немає або її заархівовано — оновіть копію на телефоні'
export const CARD_MOVED =
  'Картку вже перенесли на комп’ютері — оновіть копію на телефоні й повторіть'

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

export async function editCard(ctx: ApplyContext, op: PhoneOpOf<'card.update'>): Promise<Applied> {
  const a = ctx.api.cards
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  await a.update({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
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
