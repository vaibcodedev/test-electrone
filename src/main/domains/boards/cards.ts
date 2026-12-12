import { and, asc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm'
import {
  cardInputSchema,
  cardMoveSchema,
  type Card,
  type CardRepeatOutcome,
  type ChecklistEntry,
  type DueCard
} from '@shared/domain/boards'
import { z } from 'zod'
import { hasTime } from '@shared/due'
import type { CalendarItem } from '@shared/domain/calendar'
import { boardColumns, boards, cardChecklist, cards } from '../../db/schema'
import { newId, now } from '../../core/util'
import { splitTags } from '../context'
import { nextRepeatDue, normalizeRepeat, parseRepeat } from '../card-repeat'
import { completionOnMove, type CardRow } from './model'
import { BoardsStore } from './store'

/** Cards: create, repeat, move, checklist, due dates and the calendar. */
export abstract class BoardsCards extends BoardsStore {
  /* ───────── cards ───────── */

  createCard(input: z.input<typeof cardInputSchema>): Card {
    const [data, tagIds] = splitTags(cardInputSchema.parse(input))
    const col = this.column(data.columnId)
    // Created right in «Готово» it is simply done: the next card comes only from a move into «Готово».
    const card = this.cardRepo.insert(
      {
        ...data,
        repeat: normalizeRepeat(data.repeat, data.dueAt, now()),
        repeatNextId: null,
        boardId: col.boardId,
        position: this.nextCardPosition(data.columnId),
        ...completionOnMove(null, false, col.isDone, now())
      },
      tagIds
    )
    this.boardRepo.touch(col.boardId)
    return card
  }

  /**
   * The next card of a repeating series, when `card` has just been moved by the person from a column that isn't
   * «Готово» into one that is. Once per card (repeatNextId): back and into «Готово» again makes no second one, even
   * if the first was changed or deleted since. Goes to the end of the board's first column that isn't «Готово»;
   * `skipColumn` is the one being deleted. Runs inside the caller's transaction.
   */
  protected spawnNext(
    card: CardRow,
    boardId: string,
    out: CardRepeatOutcome,
    skipColumn?: string
  ): void {
    const rule = parseRepeat(card.repeat)
    if (!rule || card.repeatNextId) return
    const target = this.columns(boardId).find((c) => !c.isDone && c.id !== skipColumn)
    if (!target) {
      // Said in a toast; the card keeps no mark, so the series goes on once a column like that exists.
      ;(out.blocked ??= []).push(card.title)
      return
    }
    const dueAt = nextRepeatDue(rule, card.dueAt, now())
    const tagIds = (this.m.repo.tags.forMany('card', [card.id]).get(card.id) ?? []).map((t) => t.id)
    const next = this.cardRepo.insert(
      {
        boardId,
        columnId: target.id,
        title: card.title,
        description: card.description,
        priority: card.priority,
        dueAt,
        repeat: rule,
        repeatNextId: null,
        position: this.nextCardPosition(target.id),
        completedAt: null,
        completedByColumn: false
      },
      tagIds
    )
    for (const entry of this.checklist(card.id)) {
      this.db
        .insert(cardChecklist)
        .values({
          id: newId(),
          cardId: next.id,
          text: entry.text,
          done: false,
          position: entry.position
        })
        .run()
    }
    this.db.update(cards).set({ repeatNextId: next.id }).where(eq(cards.id, card.id)).run()
    ;(out.spawned ??= []).push({ id: next.id, title: next.title, dueAt })
  }

  moveCard(input: z.input<typeof cardMoveSchema>): CardRepeatOutcome {
    const { cardId, columnId, index } = cardMoveSchema.parse(input)
    const out: CardRepeatOutcome = {}
    this.m.db.tx(() => {
      const card = this.cardRepo.rowOrThrow(cardId)
      const target = this.column(columnId)
      const from = this.db
        .select({ isDone: boardColumns.isDone })
        .from(boardColumns)
        .where(eq(boardColumns.id, card.columnId))
        .get()
      const siblings = this.db
        .select({ id: cards.id })
        .from(cards)
        .where(
          and(eq(cards.columnId, columnId), isNull(cards.deletedAt), sql`${cards.id} != ${cardId}`)
        )
        .orderBy(asc(cards.position))
        .all()
        .map((r) => r.id)
      siblings.splice(Math.min(index, siblings.length), 0, cardId)
      siblings.forEach((id, i) => {
        this.db
          .update(cards)
          .set({ position: (i + 1) * 1024 })
          .where(eq(cards.id, id))
          .run()
      })
      const movedColumn = card.columnId !== columnId
      this.db
        .update(cards)
        .set({
          columnId,
          boardId: target.boardId,
          updatedAt: now(),
          // Between two «Готово» columns the card stays closed when it was: not «done this week» again.
          ...(movedColumn
            ? completionOnMove(card.completedAt, !!from?.isDone, target.isDone, now())
            : {})
        })
        .where(eq(cards.id, cardId))
        .run()
      if (movedColumn && target.isDone && !from?.isDone) this.spawnNext(card, target.boardId, out)
      this.boardRepo.touch(target.boardId)
    })
    return out
  }

  checklist(cardId: string): ChecklistEntry[] {
    return this.db
      .select()
      .from(cardChecklist)
      .where(eq(cardChecklist.cardId, cardId))
      .orderBy(asc(cardChecklist.position))
      .all()
  }

  /**
   * Cards due in the range. An archived board is put aside: its deadlines leave the calendar, reminders, the home
   * page and the weekly review — unless that very board is asked for (`boardId`).
   */
  due(range: { from: number; to: number; boardId?: string }): DueCard[] {
    const rows = this.db
      .select({
        card: cards,
        boardTitle: boards.title,
        columnTitle: boardColumns.title,
        columnIsDone: boardColumns.isDone
      })
      .from(cards)
      .innerJoin(boards, eq(boards.id, cards.boardId))
      .innerJoin(boardColumns, eq(boardColumns.id, cards.columnId))
      .where(
        and(
          isNull(cards.deletedAt),
          isNull(boards.deletedAt),
          gte(cards.dueAt, range.from),
          lte(cards.dueAt, range.to),
          range.boardId ? eq(cards.boardId, range.boardId) : eq(boards.archived, false)
        )
      )
      .orderBy(asc(cards.dueAt))
      .all()
    const hydrated = this.cardsWhere(
      inArray(
        cards.id,
        rows.map((r) => r.card.id)
      )
    )
    const byId = new Map(hydrated.map((c) => [c.id, c]))
    return rows.flatMap((r) => {
      const c = byId.get(r.card.id)
      return c
        ? [
            {
              ...c,
              boardTitle: r.boardTitle,
              columnTitle: r.columnTitle,
              columnIsDone: r.columnIsDone
            }
          ]
        : []
    })
  }

  /** Calendar feed: card deadlines (a card due at 00:00 is an all-day item). */
  calendarFeed(from: number, to: number): CalendarItem[] {
    return this.due({ from, to }).map((c) => ({
      key: `card:${c.id}`,
      source: 'card' as const,
      ref: { type: 'card' as const, id: c.id },
      title: c.title,
      startAt: c.dueAt!,
      endAt: null,
      allDay: !hasTime(c.dueAt!),
      color: null,
      done: c.columnIsDone
    }))
  }
}
