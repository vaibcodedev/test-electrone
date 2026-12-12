/** Markdown export of boards and cards (EntityDescriptor.exportBody). */

import { and, asc, eq, isNull } from 'drizzle-orm'
import type { BoardColumn, CardTemplate } from '@shared/domain/boards'
import { cardChecklist, cards } from '../../db/schema'
import type { Orm } from '../../db/client'

/** The board's columns with their live cards as a task list, then its card templates. */
export function boardMarkdown(
  db: Orm,
  boardId: string,
  columns: BoardColumn[],
  templates: CardTemplate[]
): string[] {
  const list = db
    .select({ title: cards.title, columnId: cards.columnId })
    .from(cards)
    .where(and(eq(cards.boardId, boardId), isNull(cards.deletedAt)))
    .orderBy(asc(cards.position))
    .all()
  return columns
    .flatMap((col) => [
      `## ${col.title}`,
      '',
      ...list
        .filter((c) => c.columnId === col.id)
        .map((c) => `- [${col.isDone ? 'x' : ' '}] ${c.title}`),
      ''
    ])
    .concat(
      templates.length ? ['## Шаблони карток', '', ...templates.map((t) => `- ${t.title}`), ''] : []
    )
}

/** A card's subtasks as a task list. */
export function cardMarkdown(db: Orm, cardId: string): string[] {
  const items = db
    .select({ text: cardChecklist.text, done: cardChecklist.done })
    .from(cardChecklist)
    .where(eq(cardChecklist.cardId, cardId))
    .orderBy(asc(cardChecklist.position))
    .all()
  if (!items.length) return []
  return ['## Підзадачі', '', ...items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`), '']
}
