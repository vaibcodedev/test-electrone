import type { QuickAddTarget } from '@shared/domain/system'
import type { EntityType } from '@shared/entity-types'

export interface QuickTile {
  target: QuickAddTarget
  label: string
  type: EntityType
}

/** Home quick-add tiles; the dashboard shows those whose section is in the menu (QUICK_ADD_PLACE). */
export const QUICK_TILES: QuickTile[] = [
  { target: 'idea', label: 'Записати ідею', type: 'idea' },
  { target: 'card', label: 'Нове завдання', type: 'card' },
  { target: 'snippet', label: 'Зберегти сніпет', type: 'snippet' },
  { target: 'word', label: 'Нове слово', type: 'word' }
]

/**
 * Columns of the quick-add strip by its own width (container `quick`): one under 24rem (two columns left the
 * labels ~40px), two up to 56rem, all in one row from 56rem. Tailwind sees only whole class names.
 */
export const QUICK_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 @sm/quick:grid-cols-2',
  3: 'grid-cols-1 @sm/quick:grid-cols-2 @4xl/quick:grid-cols-3',
  4: 'grid-cols-1 @sm/quick:grid-cols-2 @4xl/quick:grid-cols-4'
}

/** An odd last tile of the two-column step takes both columns, so no hole is left. */
export const QUICK_FILL = '@sm/quick:col-span-2 @4xl/quick:col-span-1'
