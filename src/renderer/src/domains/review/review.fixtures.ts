import type { Board, BoardColumn } from '@shared/domain/boards'
import type { WeekMetric, WeekSection, WeekSeries, WeekSnapshot } from '@shared/domain/review'
import type { TimeByEntry } from '@shared/domain/time'
import { DAY, T0 } from '@/lib/storybook/seed-queries'
import { ENTITY_BASE } from '@/lib/storybook/sample-data'

export const WEEK = '2026-11-23'

/** «Час за дошками й проєктами»: more groups than the fold shows at first. */
export const TIME_BY: TimeByEntry[] = [
  { key: 'project:p1', label: 'Інтернет-магазин', minutes: 760 },
  { key: 'board:b1', label: 'Розробка', minutes: 425 },
  { key: 'devProject:d1', label: 'vault', minutes: 310 },
  { key: 'checklists', label: 'Чек-листи', minutes: 95 },
  { key: 'board:b2', label: 'Особисте', minutes: 60 },
  { key: 'other', label: 'Інше', minutes: 25 },
  { key: 'project:p2', label: 'Лендінг', minutes: 15 }
]

const metric = (
  key: string,
  label: string,
  value: number,
  previous: number,
  over: Partial<WeekMetric> = {}
): WeekMetric => ({ key, label, value, previous, unit: 'count', better: 'up', ...over })

export const UP: WeekMetric = metric('done', 'Закрито завдань', 12, 7)
export const DOWN_BAD: WeekMetric = metric('cards', 'Закрито карток', 3, 9)
export const DOWN_GOOD: WeekMetric = metric('overdue', 'Прострочено', 1, 4, { better: 'down' })
export const SAME: WeekMetric = metric('notes', 'Нових нотаток', 5, 5)
export const MINUTES: WeekMetric = metric('time', 'Відпрацьовано', 1260, 900, { unit: 'minutes' })
export const PERCENT: WeekMetric = metric('rate', 'Відповіді на відгуки', 60, 40, {
  unit: 'percent'
})

export const SECTION_WORK: WeekSection = {
  id: 'work',
  title: 'Робота',
  metrics: [UP, DOWN_BAD, DOWN_GOOD, MINUTES]
}
export const SECTION_SMALL: WeekSection = {
  id: 'learning',
  title: 'Навчання',
  metrics: [SAME, PERCENT]
}

export const SNAPSHOT: WeekSnapshot = {
  weekStart: WEEK,
  from: T0 - 5 * DAY,
  to: T0 + DAY,
  sections: [SECTION_WORK, SECTION_SMALL],
  money: {
    net: { UAH: 84000, USD: 600 },
    expenses: { UAH: 21000 },
    profit: { UAH: 63000, USD: 600 },
    saved: { UAH: 10000 },
    repaid: {}
  },
  pending: [
    {
      title: 'Завдання з простроченим терміном',
      items: [
        { type: 'card', id: 'c1', title: 'Сплатити за хостинг', subtitle: 'Розробка' },
        { type: 'card', id: 'c2', title: 'Надіслати рахунок клієнту' }
      ]
    },
    {
      title: 'Заявки без відповіді',
      items: [{ type: 'application', id: 'a1', title: 'Frontend-розробник, Acme' }]
    }
  ],
  done: [
    { type: 'card', id: 'c3', title: 'Підготувати реліз бета-версії', subtitle: 'Розробка' },
    { type: 'checklist', id: 'ch1', title: 'Щотижнева перевірка' }
  ],
  upcoming: [
    { title: 'Дзвінок із клієнтом', at: T0 + 2 * DAY, route: '/calendar' },
    { title: 'Оплата підписки', at: T0 + 4 * DAY, route: '/finance', allDay: true }
  ],
  timeBy: TIME_BY
}

export const EMPTY_SNAPSHOT: WeekSnapshot = {
  ...SNAPSHOT,
  sections: [],
  money: { net: {}, expenses: {}, profit: {} },
  pending: [],
  done: [],
  upcoming: [],
  timeBy: []
}

export const BOARD: Board = {
  ...ENTITY_BASE,
  id: 'b1',
  title: 'Розробка',
  description: '',
  color: null,
  projectId: null,
  ideaId: null,
  archived: false,
  cardTemplates: [],
  tags: []
}

export const COLUMNS: BoardColumn[] = [
  {
    id: 'col1',
    boardId: 'b1',
    title: 'Беклог',
    color: null,
    isDone: false,
    position: 0,
    wipLimit: null
  },
  {
    id: 'col2',
    boardId: 'b1',
    title: 'В роботі',
    color: null,
    isDone: false,
    position: 1,
    wipLimit: null
  },
  {
    id: 'col3',
    boardId: 'b1',
    title: 'Готово',
    color: null,
    isDone: true,
    position: 2,
    wipLimit: null
  }
]

export const PLAN =
  '- [ ] Підготувати реліз\n- [ ] Оновити гайд\n- [x] Відповісти клієнту\nПросто рядок тексту'

/** Eight weeks ending with `WEEK`; keys match the metrics of `SECTION_WORK`. */
export const SERIES: WeekSeries = {
  weeks: [
    '2026-10-05',
    '2026-10-12',
    '2026-10-19',
    '2026-10-26',
    '2026-11-02',
    '2026-11-09',
    '2026-11-16',
    '2026-11-23'
  ],
  series: {
    done: [4, 9, 6, 12, 3, 8, 7, 12],
    cards: [9, 0, 5, 6, 8, 2, 9, 3],
    time: [600, 900, 0, 1200, 1500, 840, 900, 1260],
    overdue: [0, 0, 0, 0, 0, 0, 0, 0]
  }
}
