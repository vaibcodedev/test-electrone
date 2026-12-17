import { Home, Lightbulb, Plus, Settings } from 'lucide-react'
import type { EntitySummary } from '@shared/domain/common'
import type { SearchHit } from '@shared/domain/system'
import type { EntityType } from '@shared/entity-types'
import { DAY, T0 } from '@/lib/storybook/sample-data'
import type { NavItem } from '@/app/navigation'
import type { PaletteAction } from './model/palette'

const mark = (s: string): string => `\u0001${s}\u0002`

export const HITS: [EntityType, SearchHit[]][] = [
  [
    'snippet',
    [
      {
        type: 'snippet',
        id: 's1',
        title: 'Debounce-хук',
        subtitle: 'TypeScript',
        snippet: `хук ${mark('debounce')} затримує значення`,
        rank: 1
      }
    ]
  ],
  [
    'note',
    [
      {
        type: 'note',
        id: 'n1',
        title: 'Нотатки з роботи',
        snippet: `Перевірити ${mark('debounce')} в пошуку й міграції`,
        rank: 2
      },
      { type: 'note', id: 'n2', title: 'Ідеї для релізу', snippet: '', rank: 3 }
    ]
  ]
]

export const RECORDS: EntitySummary[] = [
  { type: 'note', id: 'n1', title: 'Нотатки з роботи', updatedAt: T0 - 3600_000 },
  { type: 'library', id: 'l1', title: 'framer-motion', updatedAt: T0 - DAY },
  {
    type: 'problem',
    id: 'f1',
    title: 'Порожнє вікно після збірки на Windows з дуже довгою назвою запису',
    updatedAt: T0 - 2 * DAY
  }
]

export const NAV: NavItem[] = [
  { path: '/', label: 'Головна', icon: Home },
  { path: '/ideas', label: 'Ідеї', icon: Lightbulb, countOf: 'idea' },
  { path: '/settings', label: 'Налаштування', icon: Settings }
]

export const ACTIONS: PaletteAction[] = [
  {
    id: 'new',
    label: 'Новий запис',
    icon: <Plus />,
    keywords: [],
    shortcut: 'Ctrl+Shift+Space',
    run: () => undefined
  }
]
