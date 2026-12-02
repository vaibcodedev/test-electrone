import { PALETTE } from '@shared/colors'
import type { Tag } from '@shared/domain/common'
import { DAY, T0 } from './seed-queries'

/** Common columns of a stored record (EntityBase), at the fixed story clock. */
export const ENTITY_BASE = { createdAt: T0 - 30 * DAY, updatedAt: T0 - DAY, deletedAt: null }

export const SAMPLE_TAGS: Tag[] = [
  { id: 't1', name: 'Фронтенд', color: PALETTE[0], createdAt: 1 },
  { id: 't2', name: 'Дизайн', color: PALETTE[3], createdAt: 2 },
  { id: 't3', name: 'Дуже довга назва мітки для перевірки', color: PALETTE[5], createdAt: 3 },
  { id: 't4', name: 'Без кольору', color: null, createdAt: 4 }
]
