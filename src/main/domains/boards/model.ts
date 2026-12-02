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

/** A card counts only while its board isn't in the trash (cards keep deletedAt = null when the board goes). */
export const CARD_ON_LIVE_BOARD = sql`${cards.boardId} IN (SELECT ${boards.id} FROM ${boards} WHERE ${boards.deletedAt} IS NULL)`
