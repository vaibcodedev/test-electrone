import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { BoardsApi, CardsApi } from '@shared/api'
import {
  boardListSchema,
  boardPatchSchema,
  cardCheckInputSchema,
  cardPatchSchema,
  columnInputSchema,
  columnPatchSchema,
  type CardRepeatOutcome
} from '@shared/domain/boards'
import { z } from 'zod'
import { boardColumns, cardChecklist, cards } from '../../db/schema'
import { newId, now, NotFoundError, UserError } from '../../core/util'
import { nextPosition, reorder } from '../../core/ordering'
import { idArg, orderedIds, splitTags, updateArgs } from '../context'
import { parseRepeat, repeatAfterEdit } from '../card-repeat'
import { BoardsTemplates } from './templates'

export class BoardsModule extends BoardsTemplates {
  /* ───────── API ───────── */

  boardsApi(): BoardsApi {
    return {
      list: async (query) => this.listBoards(boardListSchema.parse(query ?? {})),
      get: async (id) => this.listBoards({ ids: [idArg.parse(id)] })[0] ?? null,
      create: async (input) => {
        const board = this.createBoard(input)
        return { ...board, cardCount: 0, doneCount: 0, overdueCount: 0 }
      },
      update: async (args) => {
        const { id, patch } = updateArgs(boardPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        this.boardRepo.patch(id, data, tagIds)
        return this.listBoards({ ids: [id] })[0]!
      },
      remove: async (id) => this.boardRepo.softDelete(idArg.parse(id)),
      details: async (id) => {
        const board = this.boardRepo.get(idArg.parse(id))
        if (!board) return null
        return {
          board,
          columns: this.columns(board.id),
          cards: this.cardsWhere(eq(cards.boardId, board.id))
        }
      },
      addColumn: async (args) => {
        const { boardId, input } = z
          .object({ boardId: idArg, input: columnInputSchema })
          .parse(args)
        this.boardRepo.rowOrThrow(boardId)
        const position = nextPosition(
          this.m.db,
          boardColumns.position,
          eq(boardColumns.boardId, boardId)
        )
        const col = { id: newId(), boardId, ...input, position }
        this.db.insert(boardColumns).values(col).run()
        this.boardRepo.touch(boardId)
        return col
      },
      updateColumn: async (args) => {
        const { id, patch } = updateArgs(columnPatchSchema).parse(args)
        const before = this.column(id)
        // A «Готово» column has no WIP limit: closed cards only pile up there.
        if (patch.isDone ?? before.isDone) patch.wipLimit = null
        return this.m.db.tx(() => {
          const col = this.db
            .update(boardColumns)
            .set(patch)
            .where(eq(boardColumns.id, id))
            .returning()
            .get()!
          // Only a real flip re-stamps the cards; long-done cards keep their date (weekly review counts by it).
          // Cards in the trash are left alone: a restore matches them to their column (reattachCard).
          if (patch.isDone !== undefined && patch.isDone !== before.isDone) {
            const live = and(eq(cards.columnId, id), isNull(cards.deletedAt))
            const closing = patch.isDone
              ? this.db.select().from(cards).where(live).orderBy(asc(cards.position)).all()
              : []
            // Closing marks only the cards it closes; unmaking reopens only those — a card closed by the person
            // (moved here, created here) keeps its date. SQLite reads every SET value from the row before the update.
            if (patch.isDone)
              this.db
                .update(cards)
                .set({
                  completedAt: sql`coalesce(${cards.completedAt}, ${now()})`,
                  completedByColumn: sql`${cards.completedByColumn} OR ${cards.completedAt} IS NULL`
                })
                .where(live)
                .run()
            else
              this.db
                .update(cards)
                .set({ completedAt: null, completedByColumn: false })
                .where(and(live, eq(cards.completedByColumn, true)))
                .run()
            // The column became «Готово»: its cards are closed as by a move there, a repeating one gets its next.
            const out: CardRepeatOutcome = {}
            for (const card of closing) this.spawnNext(card, col.boardId, out)
          }
          return col
        })
      },
      removeColumn: async (args) => {
        const { id, moveCardsTo } = z
          .object({ id: idArg, moveCardsTo: idArg.nullable() })
          .parse(args)
        const col = this.column(id)
        const target = moveCardsTo ? this.column(moveCardsTo) : null
        if (target && (target.id === id || target.boardId !== col.boardId)) {
          throw new UserError('Картки можна перенести лише в іншу колонку цієї дошки')
        }
        const out: CardRepeatOutcome = {}
        this.m.db.tx(() => {
          const moved = this.db
            .select()
            .from(cards)
            .where(and(eq(cards.columnId, id), isNull(cards.deletedAt)))
            .orderBy(asc(cards.position))
            .all()
          if (target) {
            this.db
              .update(cards)
              .set({
                columnId: target.id,
                // As a move of each card (completionOnMove): from «Готово» into «Готово» the date stays.
                completedAt: !target.isDone
                  ? null
                  : col.isDone
                    ? sql`coalesce(${cards.completedAt}, ${now()})`
                    : now(),
                completedByColumn: false
              })
              .where(eq(cards.columnId, id))
              .run()
            // «Перенести й видалити» into «Готово» closes the cards like a move does: repeating ones get their next.
            if (target.isDone && !col.isDone) {
              for (const card of moved) this.spawnNext(card, col.boardId, out, id)
            }
          } else {
            for (const c of moved) this.cardRepo.softDelete(c.id)
          }
          this.db.delete(boardColumns).where(eq(boardColumns.id, id)).run()
        })
        this.boardRepo.touch(col.boardId)
        return out
      },
      reorderColumns: async (args) => {
        const { boardId, ids } = z.object({ boardId: idArg, ids: orderedIds }).parse(args)
        reorder(this.m.db, boardColumns, boardColumns.id, ids, eq(boardColumns.boardId, boardId))
      },
      ...this.templatesApi()
    }
  }

  cardsApi(): CardsApi {
    const getDetails: CardsApi['get'] = async (id) => {
      const [card] = this.cardsWhere(eq(cards.id, idArg.parse(id)))
      if (!card) return null
      const board = this.boardRepo.row(card.boardId, true)
      const col = this.db
        .select()
        .from(boardColumns)
        .where(eq(boardColumns.id, card.columnId))
        .get()
      return {
        ...card,
        checklist: this.checklist(card.id),
        boardTitle: board?.title ?? '',
        columnTitle: col?.title ?? ''
      }
    }
    return {
      get: getDetails,
      create: async (input) => this.createCard(input),
      update: async (args) => {
        const { id, patch } = updateArgs(cardPatchSchema).parse(args)
        const [{ columnId, ...data }, tagIds] = splitTags(patch)
        // Fields first, then the column: a deadline or rule changed in the same patch goes into the next card.
        const [card, repeatOutcome] = this.m.db.tx(() => {
          const current = this.cardRepo.rowOrThrow(id)
          if (data.repeat !== undefined || data.dueAt !== undefined) {
            data.repeat = repeatAfterEdit(
              { repeat: parseRepeat(current.repeat), dueAt: current.dueAt },
              data,
              now()
            )
          }
          const card = this.cardRepo.patch(id, data, tagIds)
          const out =
            columnId && current.columnId !== columnId
              ? this.moveCard({ cardId: id, columnId, index: 1_000_000 })
              : undefined
          this.boardRepo.touch(card.boardId)
          return [card, out] as const
        })
        return { ...((await getDetails(id)) ?? card), ...(repeatOutcome ? { repeatOutcome } : {}) }
      },
      remove: async (id) => this.cardRepo.softDelete(idArg.parse(id)),
      move: async (input) => this.moveCard(input),
      due: async (args) =>
        this.due(
          z.object({ from: z.number(), to: z.number(), boardId: idArg.optional() }).parse(args)
        ),
      addCheck: async (args) => {
        const { cardId, text } = cardCheckInputSchema.extend({ cardId: idArg }).parse(args)
        this.cardRepo.rowOrThrow(cardId)
        const position = nextPosition(
          this.m.db,
          cardChecklist.position,
          eq(cardChecklist.cardId, cardId)
        )
        const entry = { id: newId(), cardId, text, done: false, position }
        this.db.insert(cardChecklist).values(entry).run()
        this.cardRepo.touch(cardId)
        return entry
      },
      updateCheck: async (args) => {
        const { id, ...patch } = z
          .object({
            id: idArg,
            text: cardCheckInputSchema.shape.text.optional(),
            done: z.boolean().optional()
          })
          .parse(args)
        const entry = this.db
          .update(cardChecklist)
          .set(patch)
          .where(eq(cardChecklist.id, id))
          .returning()
          .get()
        if (!entry) throw new NotFoundError('Пункт', id)
        this.cardRepo.touch(entry.cardId)
        return entry
      },
      removeCheck: async (id) => {
        this.db
          .delete(cardChecklist)
          .where(eq(cardChecklist.id, idArg.parse(id)))
          .run()
      },
      reorderChecks: async (args) => {
        const { cardId, ids } = z.object({ cardId: idArg, ids: orderedIds }).parse(args)
        reorder(this.m.db, cardChecklist, cardChecklist.id, ids, eq(cardChecklist.cardId, cardId))
      },
      ...this.cardTemplatesApi()
    }
  }
}

export { DEFAULT_COLUMNS, CARD_ON_LIVE_BOARD } from './model'
