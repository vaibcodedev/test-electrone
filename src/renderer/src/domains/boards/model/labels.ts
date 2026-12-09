import type { Priority } from '@shared/domain/boards'

export const PRIORITY_LABEL: Record<Priority, string> = {
  none: 'Без пріоритету',
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
  urgent: 'Терміново'
}

export type BoardView = 'kanban' | 'list' | 'calendar'

export const BOARD_VIEWS: { value: BoardView; label: string }[] = [
  { value: 'kanban', label: 'Канбан' },
  { value: 'list', label: 'Список' },
  { value: 'calendar', label: 'Календар' }
]
