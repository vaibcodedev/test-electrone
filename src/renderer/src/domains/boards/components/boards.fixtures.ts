import { PALETTE } from '@shared/colors'
import type {
  Board,
  BoardColumn,
  BoardDetails,
  BoardSummary,
  Card,
  CardDetails,
  CardRepeat,
  CardTemplate
} from '@shared/domain/boards'
import type { BoardActions, ChecklistActions, KanbanActions } from '../model/actions'

const NOW = Date.now()
const DAY = 86_400_000
export const TAGS = [
  { id: 't1', name: 'Фронтенд', color: PALETTE[3], createdAt: 1 },
  { id: 't2', name: 'Терміново', color: PALETTE[5], createdAt: 2 },
  { id: 't3', name: 'Дизайн', color: PALETTE[1], createdAt: 3 }
]

const entity = { createdAt: NOW - 30 * DAY, updatedAt: NOW - 3_600_000, deletedAt: null }

export const BOARD: Board = {
  ...entity,
  id: 'b1',
  title: 'Bloom Store — редизайн',
  description: 'Редизайн **інтернет-магазину**: макети, верстка, запуск.',
  color: null,
  projectId: null,
  ideaId: null,
  archived: false,
  cardTemplates: [],
  tags: TAGS.slice(0, 2)
}

export const BOARD_SUMMARY: BoardSummary = {
  ...BOARD,
  cardCount: 12,
  doneCount: 5,
  overdueCount: 2
}

export const BOARD_SUMMARY_EMPTY: BoardSummary = {
  ...BOARD,
  id: 'b2',
  title: 'Нова дошка',
  description: '',
  tags: [],
  cardCount: 0,
  doneCount: 0,
  overdueCount: 0
}

export const BOARD_SUMMARY_ARCHIVED: BoardSummary = {
  ...BOARD_SUMMARY,
  id: 'b3',
  title: 'Дуже довга назва архівної дошки, що не вміщується в один рядок плитки',
  archived: true,
  overdueCount: 0
}

const column = (id: string, title: string, position: number, isDone = false): BoardColumn => ({
  id,
  boardId: 'b1',
  title,
  color: null,
  isDone,
  position,
  wipLimit: null
})

export const COLUMNS: BoardColumn[] = [
  column('col1', 'Беклог', 0),
  column('col2', 'У роботі', 1),
  column('col3', 'Рев’ю', 2),
  column('col4', 'Готово', 3, true)
]

export const WEEKLY: CardRepeat = { freq: 'weekly', days: [1, 3, 5] }

const card = (id: string, columnId: string, title: string, extra?: Partial<Card>): Card => ({
  ...entity,
  id,
  boardId: 'b1',
  columnId,
  title,
  description: '',
  priority: 'none',
  dueAt: null,
  position: 0,
  completedAt: null,
  repeat: null,
  repeatNextId: null,
  checklistTotal: 0,
  checklistDone: 0,
  tags: [],
  ...extra
})

/** A plain card: title only. */
export const CARD_PLAIN = card('k1', 'col1', 'Оновити іконки')

/** Every optional part: priority, description, tags, due date, repeat, checklist. */
export const CARD_FULL = card('k2', 'col2', 'Зверстати сторінку товару', {
  description: 'Галерея, вибір **варіанта**, блок «Разом купують».',
  priority: 'high',
  dueAt: NOW + 2 * DAY,
  repeat: WEEKLY,
  checklistTotal: 4,
  checklistDone: 2,
  tags: TAGS
})

export const CARD_OVERDUE = card('k3', 'col2', 'Виправити оплату', {
  priority: 'urgent',
  dueAt: NOW - 3 * DAY
})

export const CARD_DONE = card('k4', 'col4', 'Налаштувати CI', {
  priority: 'low',
  dueAt: NOW - DAY,
  checklistTotal: 3,
  checklistDone: 3,
  completedAt: NOW - DAY
})

export const CARD_HUGE = card(
  'k5',
  'col1',
  'Дуже довга назва картки, яка перевіряє обрізання. '.repeat(5),
  {
    description: 'Дуже довгий опис. '.repeat(40),
    priority: 'medium',
    tags: TAGS,
    dueAt: NOW + 20 * DAY
  }
)

export const CARDS: Card[] = [
  { ...CARD_PLAIN, position: 0 },
  { ...CARD_HUGE, position: 1 },
  { ...CARD_FULL, position: 0 },
  { ...CARD_OVERDUE, position: 1 },
  card('k6', 'col3', 'Рев’ю макетів кошика', { priority: 'medium', position: 0 }),
  { ...CARD_DONE, position: 0 }
]

export const DETAILS: BoardDetails = { board: BOARD, columns: COLUMNS, cards: CARDS }
export const DETAILS_EMPTY: BoardDetails = { board: BOARD, columns: COLUMNS, cards: [] }

export const CARD_DETAILS: CardDetails = {
  ...CARD_FULL,
  boardTitle: BOARD.title,
  columnTitle: 'У роботі',
  checklist: [
    { id: 'ch1', cardId: 'k2', text: 'Галерея зображень', done: true, position: 0 },
    { id: 'ch2', cardId: 'k2', text: 'Вибір варіанта', done: true, position: 1 },
    { id: 'ch3', cardId: 'k2', text: 'Блок «Разом купують»', done: false, position: 2 },
    { id: 'ch4', cardId: 'k2', text: 'Адаптив для мобільних', done: false, position: 3 }
  ]
}

/** Card templates of a board: a full one, a bare one, one with a long title. */
export const TEMPLATES: CardTemplate[] = [
  {
    id: 'tpl1',
    title: 'Баг',
    description: 'Кроки відтворення, очікувано / насправді.',
    priority: 'high',
    checklist: ['Відтворити', 'Виправити', 'Перевірити на проді'],
    tagIds: ['t2']
  },
  { id: 'tpl2', title: 'Ідея', description: '', priority: 'none', checklist: [], tagIds: [] },
  {
    id: 'tpl3',
    title: 'Дуже довга назва шаблону, що не вміщується в один рядок меню. '.repeat(2),
    description: '',
    priority: 'low',
    checklist: ['Один пункт'],
    tagIds: TAGS.map((t) => t.id)
  }
]

/** A column with a WIP limit of 2 (the «У роботі» fixture holds more cards: over it). */
export const COLUMN_LIMITED: BoardColumn = { ...COLUMNS[1], wipLimit: 2 }

/** Kanban requests that do nothing: a story shows the column, not the server. */
export const NO_KANBAN_ACTIONS: KanbanActions = {
  addColumn: () => undefined,
  addingColumn: false,
  updateColumn: () => undefined,
  removeColumn: () => undefined,
  createCard: () => undefined,
  creatingIn: null
}

/** Checklist requests that do nothing. */
export const NO_CHECKLIST_ACTIONS: ChecklistActions = {
  add: () => undefined,
  adding: false,
  setDone: () => undefined,
  rename: () => undefined,
  remove: () => undefined
}

/** Board requests that do nothing. */
export const NO_BOARD_ACTIONS: BoardActions = {
  rename: () => undefined,
  setArchived: () => undefined,
  remove: () => undefined
}
