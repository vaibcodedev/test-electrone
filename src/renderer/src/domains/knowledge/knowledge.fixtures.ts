import type { CopiedItem } from '@shared/api'
import type { EntitySummary } from '@shared/domain/common'
import { DAY, T0 } from '@/lib/storybook/sample-data'
import type { ListQuery } from './model/sections'

export const LOADED: ListQuery = { isLoading: false, isError: false, refetch: () => undefined }
export const LOADING: ListQuery = { isLoading: true, isError: false, refetch: () => undefined }
export const FAILED: ListQuery = { isLoading: false, isError: true, refetch: () => undefined }

export const COPIED: CopiedItem[] = [
  { type: 'snippet', id: 's1', title: 'Debounce-хук', sub: 'TypeScript', count: 14 },
  { type: 'claude', id: 'c1', title: 'Рев’ю дифу перед комітом', sub: 'Промт', count: 9 },
  { type: 'snippet', id: 's2', title: 'Форматування дати', sub: 'JavaScript', count: 1 }
]

export const RECENT: EntitySummary[] = [
  {
    type: 'note',
    id: 'n1',
    title: 'Нотатки з роботи',
    subtitle: 'Робота',
    updatedAt: T0 - 3600_000
  },
  { type: 'snippet', id: 's1', title: 'Debounce-хук', subtitle: 'TypeScript', updatedAt: T0 - DAY },
  { type: 'library', id: 'l1', title: 'framer-motion', updatedAt: T0 - 3 * DAY },
  { type: 'problem', id: 'f1', title: 'Порожнє вікно після збірки', updatedAt: T0 - 6 * DAY }
]
