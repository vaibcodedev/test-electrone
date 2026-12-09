import { CalendarDays, List, SquareKanban, type LucideIcon } from 'lucide-react'
import type { Priority } from '@shared/domain/boards'

export const PRIORITY_LABEL: Record<Priority, string> = {
  none: 'Без пріоритету',
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
  urgent: 'Терміново'
}

export type BoardView = 'kanban' | 'list' | 'calendar'

/** The board's views; `icon` — the switch in a narrow header (the name goes to its tooltip). */
export const BOARD_VIEWS: { value: BoardView; label: string; icon: LucideIcon }[] = [
  { value: 'kanban', label: 'Канбан', icon: SquareKanban },
  { value: 'list', label: 'Список', icon: List },
  { value: 'calendar', label: 'Календар', icon: CalendarDays }
]
