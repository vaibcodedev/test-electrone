import type { EntityType } from '@shared/entity-types'
import type { PaletteColor } from '@shared/colors'

/**
 * `color` — the section's own hue from the shared palette (never lime: that is the screen's one accent), tinting
 * its icon so six tiles don't read as one grey block; `hint` — what goes there, said while the section is empty.
 */
export interface KnowledgeSection {
  type: EntityType
  label: string
  path: string
  color: PaletteColor
  hint: string
}

export const SECTIONS: KnowledgeSection[] = [
  {
    type: 'note',
    label: 'Нотатки',
    path: '/notes',
    color: '#5aa9f0',
    hint: 'Домовленості, процеси, чернетки'
  },
  {
    type: 'claude',
    label: 'ШІ-база',
    path: '/claude',
    color: '#c98af0',
    hint: 'Промти й вдалі відповіді'
  },
  {
    type: 'snippet',
    label: 'Сніпети',
    path: '/snippets',
    color: '#7c8cf8',
    hint: 'Шматки коду під рукою'
  },
  {
    type: 'component',
    label: 'Компоненти',
    path: '/components',
    color: '#3fbf9b',
    hint: 'UI з живим превью'
  },
  {
    type: 'library',
    label: 'Бібліотеки',
    path: '/libraries',
    color: '#f5a524',
    hint: 'Пакети з нотатками'
  },
  {
    type: 'problem',
    label: 'Проблеми',
    path: '/problems',
    color: '#f06b6b',
    hint: 'Проблема → як вирішили'
  },
  {
    type: 'design',
    label: 'Галерея',
    path: '/designs',
    color: '#c98af0',
    hint: 'Скриншоти й добірки'
  },
  {
    type: 'bookmark',
    label: 'Закладки',
    path: '/bookmarks',
    color: '#9a9f93',
    hint: 'Статті, відео, курси'
  }
]

// «Добірки» have no tile of their own: they live inside «Галерея».
export const KNOWLEDGE_TYPES = new Set<EntityType>([...SECTIONS.map((s) => s.type), 'moodboard'])

/** What a list card needs to know about its query to show stubs, an error or the empty phrase. */
export interface ListQuery {
  isLoading: boolean
  isError: boolean
  refetch: () => unknown
}

/** At most this many rows in «Нещодавнє» and in the open problems card (their skeletons draw as many). */
export const RECENT_MAX = 8
export const OPEN_PROBLEMS_MAX = 6
