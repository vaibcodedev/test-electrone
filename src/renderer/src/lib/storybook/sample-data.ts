import { PALETTE } from '@shared/colors'
import type { Tag } from '@shared/domain/common'

/** Fixed clock for fixtures: stories must look the same on every run. */
export const T0 = new Date(2026, 10, 25, 12, 0).getTime()
export const DAY = 24 * 60 * 60 * 1000

/** Common columns of a stored record (EntityBase), at the fixed story clock. */
export const ENTITY_BASE = { createdAt: T0 - 30 * DAY, updatedAt: T0 - DAY, deletedAt: null }

export const SAMPLE_TAGS: Tag[] = [
  { id: 't1', name: 'Фронтенд', color: PALETTE[0], createdAt: 1 },
  { id: 't2', name: 'Дизайн', color: PALETTE[3], createdAt: 2 },
  { id: 't3', name: 'Дуже довга назва мітки для перевірки', color: PALETTE[5], createdAt: 3 },
  { id: 't4', name: 'Без кольору', color: null, createdAt: 4 }
]

/** Records at the limits (a tile must hold them): 12 tags, a 200-character title, a 50 000-character text. */
export const MANY_TAGS: Tag[] = Array.from({ length: 12 }, (_, i) => ({
  id: `tm${i}`,
  name: `мітка-${i + 1}`,
  color: PALETTE[i % PALETTE.length],
  createdAt: 10 + i
}))
export const MONSTER_TITLE = 'Надзвичайнодовгаоднесловобезпробілів'.repeat(6).slice(0, 200)
export const MONSTER_TEXT = '**Довгий** абзац тексту для перевірки обрізання. '
  .repeat(1000)
  .slice(0, 50_000)
