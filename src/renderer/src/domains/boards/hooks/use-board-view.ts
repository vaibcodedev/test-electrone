import { useUi } from '@/stores/ui-store'
import type { BoardView } from '../model/labels'

/** The board's remembered view (kanban by default): the same for every board. */
export function useBoardView(): BoardView {
  return (useUi((s) => s.views.board) as BoardView | undefined) ?? 'kanban'
}
