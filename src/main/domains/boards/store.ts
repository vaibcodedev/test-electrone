import { and, asc, eq, inArray, isNull, lt, sql } from 'drizzle-orm'
import {
  boardInputSchema,
  cardInputSchema,
  parseCardTemplates,
  type Board,
  type BoardColumn,
  type BoardSummary,
  type Card,
  type CardTemplate
} from '@shared/domain/boards'
import { z } from 'zod'
import { isOverdue } from '@shared/due'
import { fieldMax } from '@shared/domain/limits'
import { boardColumns, boards, cardChecklist, cards } from '../../db/schema'
import type { Orm } from '../../db/client'
import { SoftRepository } from '../../core/soft-repository'
import type { EntityDescriptor } from '../../core/registry'
import { excerpt, newId, now, NotFoundError, UserError } from '../../core/util'
import { nextPosition } from '../../core/ordering'
import { splitTags, type ModuleContext } from '../context'
import { parseRepeat } from '../card-repeat'
import {
  CARD_ON_LIVE_BOARD,
  DEFAULT_COLUMNS,
  PRIORITY_LABEL,
  type BoardRow,
  type CardRow
} from './model'

/** Boards, columns and the card queries. */
export abstract class BoardsStore {
  readonly boardRepo: SoftRepository<BoardRow, Board>
  readonly cardRepo: SoftRepository<CardRow, Card>
  readonly descriptors: EntityDescriptor[]

  constructor(protected readonly m: ModuleContext) {
    const boardDescriptor: EntityDescriptor = {
      type: 'board',
      table: boards,
      searchDoc: (r) => ({ title: r.title, body: r.description }),
      summary: (r) => ({ title: r.title, subtitle: excerpt(r.description) }),
      textField: { column: 'description', max: fieldMax(boardInputSchema.shape.description) },
      dependents: (id) =>
        m.db.orm
          .select({ id: cards.id })
          .from(cards)
          .where(eq(cards.boardId, id))
          .all()
          .map((c) => ({ type: 'card' as const, id: c.id })),
      exportBody: (r) => this.exportBody(r.id, parseCardTemplates(r.cardTemplates)),
      // Templates are managed from the board, not in its «Редагувати» mode: «Скасувати» there never drops
      // a template saved from a card meanwhile. The JSON export still has them; Markdown — in exportBody.
      systemFields: ['cardTemplates']
    }
    const cardDescriptor: EntityDescriptor = {
      type: 'card',
      table: cards,
      searchDoc: (r) => ({ title: r.title, body: r.description }),
      summary: (r) => ({ title: r.title, subtitle: PRIORITY_LABEL[r.priority] || undefined }),
      textField: { column: 'description', max: fieldMax(cardInputSchema.shape.description) },
      // Cards of a board in the trash stay deletedAt = null; this hides them from feeds, pins, links, search.
      aliveWhere: CARD_ON_LIVE_BOARD,
      parentHint: 'Спершу відновіть дошку, до якої належить ця картка',
      onRestore: (r) => this.reattachCard(r as CardRow),
      exportBody: (r) => this.cardExportBody(r.id),
      // «Скасувати» after a move into «Готово» brings the card back, but the next card of its series stays made:
      // keeping the mark means moving it into «Готово» again creates no second one.
      systemFields: ['repeatNextId']
    }
    this.descriptors = [boardDescriptor, cardDescriptor]
    this.boardRepo = new SoftRepository<BoardRow, Board>(m.repo, boardDescriptor, (r, tags) => ({
      ...r,
      cardTemplates: parseCardTemplates(r.cardTemplates),
      tags
    }))
    this.cardRepo = new SoftRepository<CardRow, Card>(m.repo, cardDescriptor, (r, tags) => ({
      ...r,
      priority: r.priority as Card['priority'],
      repeat: parseRepeat(r.repeat),
      tags,
      checklistTotal: 0,
      checklistDone: 0
    }))
  }

  protected get db(): Orm {
    return this.m.db.orm
  }

  /* ───────── boards ───────── */

  createBoard(input: z.input<typeof boardInputSchema>, extra: { ideaId?: string } = {}): Board {
    const [data, tagIds] = splitTags(boardInputSchema.parse(input))
    return this.m.db.tx(() => {
      const board = this.boardRepo.insert(
        { ...data, ideaId: extra.ideaId ?? null, archived: false, cardTemplates: [] },
        tagIds
      )
      DEFAULT_COLUMNS.forEach((c, i) => {
        this.db
          .insert(boardColumns)
          .values({
            id: newId(),
            boardId: board.id,
            title: c.title,
            isDone: !!c.isDone,
            position: i,
            color: null
          })
          .run()
      })
      return board
    })
  }

  listBoards(
    opts: { ids?: string[]; projectId?: string; limit?: number; offset?: number } = {}
  ): BoardSummary[] {
    const list = this.boardRepo.listWhere(
      [
        opts.ids ? inArray(boards.id, opts.ids) : undefined,
        // A CRM project's boards («Дошка» on the project page): boards.projectId, set when the board is made there.
        opts.projectId ? eq(boards.projectId, opts.projectId) : undefined
      ],
      [sql`${boards.archived} ASC`, this.boardRepo.favoritesFirst(), sql`${boards.updatedAt} DESC`],
      opts.limit,
      opts.offset
    )
    if (!list.length) return []
    const ids = list.map((b) => b.id)
    const overdue = this.overdueByBoard(ids)
    const stats = this.db
      .select({
        boardId: cards.boardId,
        total: sql<number>`count(*)`,
        done: sql<number>`sum(CASE WHEN ${boardColumns.isDone} THEN 1 ELSE 0 END)`
      })
      .from(cards)
      .innerJoin(boardColumns, eq(boardColumns.id, cards.columnId))
      .where(and(isNull(cards.deletedAt), inArray(cards.boardId, ids)))
      .groupBy(cards.boardId)
      .all()
    const byBoard = new Map(stats.map((s) => [s.boardId, s]))
    return list.map((b) => {
      const s = byBoard.get(b.id)
      return {
        ...b,
        cardCount: s?.total ?? 0,
        doneCount: s?.done ?? 0,
        overdueCount: overdue.get(b.id) ?? 0
      }
    })
  }

  /** Missed deadlines per board, by the shared rule (`isOverdue`): SQL only narrows to the unfinished past ones. */
  private overdueByBoard(ids: string[]): Map<string, number> {
    const t = now()
    const rows = this.db
      .select({ boardId: cards.boardId, dueAt: cards.dueAt })
      .from(cards)
      .innerJoin(boardColumns, eq(boardColumns.id, cards.columnId))
      .where(
        and(
          isNull(cards.deletedAt),
          inArray(cards.boardId, ids),
          eq(boardColumns.isDone, false),
          lt(cards.dueAt, t)
        )
      )
      .all()
    const out = new Map<string, number>()
    for (const r of rows)
      if (isOverdue(r.dueAt, false, t)) out.set(r.boardId, (out.get(r.boardId) ?? 0) + 1)
    return out
  }

  columns(boardId: string): BoardColumn[] {
    return this.db
      .select()
      .from(boardColumns)
      .where(eq(boardColumns.boardId, boardId))
      .orderBy(asc(boardColumns.position))
      .all()
  }

  /** Cards with checklist counters. */
  cardsWhere(...conditions: Parameters<typeof and>): Card[] {
    const rows = this.db
      .select()
      .from(cards)
      .where(and(isNull(cards.deletedAt), ...conditions))
      .orderBy(asc(cards.position))
      .all()
    const hydrated = this.cardRepo.hydrate(rows)
    if (!hydrated.length) return hydrated
    const counts = this.db
      .select({
        cardId: cardChecklist.cardId,
        total: sql<number>`count(*)`,
        done: sql<number>`sum(${cardChecklist.done})`
      })
      .from(cardChecklist)
      .where(
        inArray(
          cardChecklist.cardId,
          hydrated.map((c) => c.id)
        )
      )
      .groupBy(cardChecklist.cardId)
      .all()
    const byCard = new Map(counts.map((c) => [c.cardId, c]))
    return hydrated.map((c) => ({
      ...c,
      checklistTotal: byCard.get(c.id)?.total ?? 0,
      checklistDone: byCard.get(c.id)?.done ?? 0
    }))
  }

  /**
   * A restored card whose column was deleted meanwhile («Видалити колонку разом з картками») would be
   * invisible on its board: it goes to the end of the board's first column instead. In its own column it is closed
   * or reopened to match it.
   */
  private reattachCard(card: CardRow): void {
    const own = this.db
      .select({ isDone: boardColumns.isDone })
      .from(boardColumns)
      .where(eq(boardColumns.id, card.columnId))
      .get()
    if (own) {
      // The column may have become (or stopped being) «Готово» while the card was in the trash.
      if (own.isDone !== (card.completedAt !== null))
        this.db
          .update(cards)
          .set({ completedAt: own.isDone ? now() : null })
          .where(eq(cards.id, card.id))
          .run()
      return
    }
    const first = this.columns(card.boardId)[0]
    if (!first)
      throw new UserError('На дошці немає колонок — додайте колонку й відновіть картку ще раз')
    this.db
      .update(cards)
      .set({
        columnId: first.id,
        position: this.nextCardPosition(first.id),
        completedAt: first.isDone ? (card.completedAt ?? now()) : null
      })
      .where(eq(cards.id, card.id))
      .run()
  }

  protected nextCardPosition(columnId: string): number {
    return nextPosition(this.m.db, cards.position, eq(cards.columnId, columnId), 1024)
  }

  protected column(id: string): BoardColumn {
    const col = this.db.select().from(boardColumns).where(eq(boardColumns.id, id)).get()
    if (!col) throw new NotFoundError('Колонка', id)
    return col
  }

  /** The board a column belongs to; a board in the trash takes no new cards from outside. */
  boardIdOfColumn(columnId: string): string {
    return this.boardRepo.rowOrThrow(this.column(columnId).boardId).id
  }

  /** Markdown export of a card: its subtasks as a task list. */
  private cardExportBody(cardId: string): string[] {
    const items = this.db
      .select({ text: cardChecklist.text, done: cardChecklist.done })
      .from(cardChecklist)
      .where(eq(cardChecklist.cardId, cardId))
      .orderBy(asc(cardChecklist.position))
      .all()
    if (!items.length) return []
    return ['## Підзадачі', '', ...items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`), '']
  }

  /** Markdown export: the board's columns with their cards as a task list. */
  private exportBody(boardId: string, templates: CardTemplate[]): string[] {
    const list = this.db
      .select({ title: cards.title, columnId: cards.columnId })
      .from(cards)
      .where(and(eq(cards.boardId, boardId), isNull(cards.deletedAt)))
      .orderBy(asc(cards.position))
      .all()
    return this.columns(boardId)
      .flatMap((col) => [
        `## ${col.title}`,
        '',
        ...list
          .filter((c) => c.columnId === col.id)
          .map((c) => `- [${col.isDone ? 'x' : ' '}] ${c.title}`),
        ''
      ])
      .concat(
        templates.length
          ? ['## Шаблони карток', '', ...templates.map((t) => `- ${t.title}`), '']
          : []
      )
  }
}
