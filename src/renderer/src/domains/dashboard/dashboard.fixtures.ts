import type { DueCard } from '@shared/domain/boards'
import type { Bookmark } from '@shared/domain/bookmarks'
import type { CalendarItem } from '@shared/domain/calendar'
import type { ActiveTimer } from '@shared/domain/time'
import type { EntitySummary } from '@shared/domain/common'
import type { Idea } from '@shared/domain/ideas'
import type { Word } from '@shared/domain/english'
import type { PinnedEntity } from '@shared/domain/system'
import { DAY, T0 } from '@/lib/storybook/seed-queries'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

const card = (id: string, title: string, over: Partial<DueCard> = {}): DueCard => ({
  ...ENTITY_BASE,
  id,
  boardId: 'b1',
  columnId: 'col1',
  title,
  description: '',
  priority: 'medium',
  dueAt: T0,
  position: 0,
  completedAt: null,
  repeat: null,
  repeatNextId: null,
  checklistTotal: 0,
  checklistDone: 0,
  tags: [],
  boardTitle: 'Розробка',
  columnTitle: 'В роботі',
  columnIsDone: false,
  ...over
})

export const TODAY_CARDS: DueCard[] = [
  card('c1', 'Підготувати реліз бета-версії', { priority: 'high' }),
  card('c2', 'Оновити гайд новими розділами', { checklistTotal: 4, checklistDone: 2 }),
  card('c3', 'Відповісти клієнту щодо правок', {
    completedAt: T0,
    columnIsDone: true,
    columnTitle: 'Готово'
  })
]
export const OVERDUE_CARDS: DueCard[] = [
  card('c4', 'Сплатити за хостинг', { priority: 'urgent', dueAt: T0 - 2 * DAY })
]

const item = (
  key: string,
  title: string,
  hours: number,
  over: Partial<CalendarItem> = {}
): CalendarItem => ({
  key,
  source: 'event',
  ref: { type: 'event', id: key },
  title,
  startAt: T0 + hours * 3600_000,
  endAt: null,
  allDay: false,
  color: null,
  done: false,
  ...over
})

export const AGENDA: CalendarItem[] = [
  item('a1', 'Дзвінок із клієнтом', 2, { color: '#5aa9f0' }),
  item('a2', 'Дедлайн: макети лендінгу', 26, { source: 'card', ref: { type: 'card', id: 'c1' } }),
  item('a3', 'Оплата підписки', 50, { source: 'subscription', allDay: true })
]

export const PINNED: PinnedEntity[] = [
  { kind: 'pin', type: 'note', id: 'n1', title: 'Нотатки з роботи', position: 0 },
  { kind: 'favorite', type: 'library', id: 'l1', title: 'framer-motion', position: 1 },
  {
    kind: 'pin',
    type: 'snippet',
    id: 's1',
    title: 'Debounce-хук',
    subtitle: 'TypeScript',
    position: 2
  }
]

export const MANY_PINNED: PinnedEntity[] = Array.from({ length: 10 }, (_, i) => ({
  kind: 'pin' as const,
  type: 'note' as const,
  id: `np${i}`,
  title: `Закріплена нотатка ${i + 1}`,
  position: i
}))

const idea = (id: string, title: string): Idea => ({
  ...ENTITY_BASE,
  id,
  title,
  body: '',
  status: 'inbox',
  impact: 0,
  boardId: null,
  tags: []
})
export const INBOX_IDEAS: Idea[] = [
  idea('i1', 'Темна тема для розширення браузера'),
  idea('i2', 'Експорт нотаток у PDF')
]

const bookmark = (id: string, title: string, over: Partial<Bookmark>): Bookmark => ({
  ...ENTITY_BASE,
  id,
  title,
  url: 'https://developer.mozilla.org/docs/Web/CSS',
  kind: 'docs',
  description: '',
  siteName: null,
  faviconPath: null,
  imagePath: null,
  imageCustom: false,
  reading: true,
  lastOpenedAt: null,
  metaFetchedAt: null,
  status: 'in_progress',
  progress: 0,
  rating: 0,
  notes: '',
  finishedAt: null,
  tags: [],
  ...over
})
export const READING: Bookmark[] = [
  bookmark('b1', 'Container Queries: повний посібник', { progress: 45 }),
  bookmark('b2', 'Огляд нових можливостей Vite', { kind: 'video', progress: 10 })
]

export const RECENT: EntitySummary[] = [
  { type: 'note', id: 'n1', title: 'Нотатки з роботи', updatedAt: T0 - 3600_000 },
  { type: 'snippet', id: 's1', title: 'Debounce-хук', subtitle: 'TypeScript', updatedAt: T0 - DAY },
  { type: 'library', id: 'l1', title: 'framer-motion', updatedAt: T0 - 3 * DAY }
]

export const WORD: Word = {
  ...ENTITY_BASE,
  id: 'w1',
  term: 'ubiquitous',
  translation: 'всюдисущий',
  kind: 'word',
  transcription: 'juːˈbɪk.wɪ.təs',
  example: 'Smartphones are ubiquitous.',
  exampleTranslation: 'Смартфони всюдисущі.',
  context: '',
  notes: '',
  ease: 2.5,
  intervalDays: 1,
  repetitions: 0,
  lapses: 0,
  dueAt: T0,
  lastReviewedAt: null,
  stage: 'learning',
  tags: SAMPLE_TAGS.slice(0, 1)
}

export const TIMER: ActiveTimer = {
  id: 'te1',
  entityType: 'project',
  entityId: 'p1',
  title: 'Редизайн сайту',
  description: '',
  startedAt: T0 - 95 * 60_000,
  endedAt: null,
  minutes: 95,
  billable: true,
  source: 'timer',
  createdAt: T0 - 95 * 60_000,
  pendingIdle: null
}

export const ACTIVITY = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(T0 - (13 - i) * DAY)
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { day, count: [0, 2, 1, 0, 4, 3, 0, 1, 5, 2, 0, 3, 6, 2][i] }
})
