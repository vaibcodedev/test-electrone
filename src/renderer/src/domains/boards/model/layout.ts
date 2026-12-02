import type { BoardDetails } from '@shared/domain/boards'

/** Card ids per column id, in their order: the kanban's local truth during a drag. */
export type Layout = Record<string, string[]>

export function buildLayout(details: BoardDetails): Layout {
  const layout: Layout = Object.fromEntries(details.columns.map((c) => [c.id, [] as string[]]))
  for (const card of [...details.cards].sort((a, b) => a.position - b.position)) {
    layout[card.columnId]?.push(card.id)
  }
  return layout
}
