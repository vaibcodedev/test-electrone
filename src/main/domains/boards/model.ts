/** Board and card rows and labels. */

import { sql } from 'drizzle-orm'
import { boards, cards } from '../../db/schema'

export type BoardRow = typeof boards.$inferSelect

export type CardRow = typeof cards.$inferSelect

export const DEFAULT_COLUMNS: { title: string; isDone?: boolean }[] = [
  { title: 'Беклог' },
  { title: 'У роботі' },
  { title: 'Рев’ю' },
  { title: 'Готово', isDone: true }
]

export const PRIORITY_LABEL: Record<string, string> = {
  none: '',
  low: 'низький',
  medium: 'середній',
  high: 'високий',
  urgent: 'терміново'
}

/**
 * The one rule for a card's completion when it lands in a column by the person's move (or a restore): into «Готово»
 * from an open column it is closed now, between two «Готово» columns it keeps its date, into an open column it is
 * reopened. Always its own close or reopen, never «closed by the column» — that mark is set only when a column is made
 * «Готово» (`updateColumn`), and only such cards are reopened when it is unmade.
 */
export function completionOnMove(
  completedAt: number | null,
  fromDone: boolean,
  toDone: boolean,
  at: number
): { completedAt: number | null; completedByColumn: false } {
  return {
    completedAt: toDone ? (fromDone ? (completedAt ?? at) : at) : null,
    completedByColumn: false
  }
}

/** A card counts only while its board isn't in the trash (cards keep deletedAt = null when the board goes). */
export const CARD_ON_LIVE_BOARD = sql`${cards.boardId} IN (SELECT ${boards.id} FROM ${boards} WHERE ${boards.deletedAt} IS NULL)`
