import { PALETTE } from '@shared/colors'
import type { Checklist, ChecklistItem } from '@shared/domain/checklists'

const NOW = Date.now()
const HOUR = 3_600_000

const TAGS = [
  { id: 't1', name: 'Реліз', color: PALETTE[0], createdAt: 1 },
  { id: 't2', name: 'Фронтенд', color: PALETTE[3], createdAt: 2 }
]

const base = { createdAt: NOW - 90 * HOUR, deletedAt: null, templateId: null, projectId: null }

/** A template with a description and tags. */
export const TEMPLATE: Checklist = {
  ...base,
  id: 'c1',
  title: 'Перед деплоєм',
  description: 'Кроки, які повторюю **щоразу** перед виходом нової версії на продакшн.',
  kind: 'template',
  total: 8,
  done: 0,
  tags: TAGS,
  updatedAt: NOW - 5 * HOUR
}

/** A template with no items, no description, no tags. */
export const TEMPLATE_EMPTY: Checklist = {
  ...TEMPLATE,
  id: 'c2',
  title: 'Новий шаблон',
  description: '',
  total: 0,
  tags: []
}

/** A template with a very long title and description. */
export const TEMPLATE_HUGE: Checklist = {
  ...TEMPLATE,
  id: 'c3',
  title:
    'Перевірка якості релізу мобільного застосунку на всіх підтримуваних пристроях і версіях ОС',
  description: 'Дуже докладний опис шаблону. '.repeat(20),
  total: 42
}

export const RUN_IN_PROGRESS: Checklist = {
  ...TEMPLATE,
  id: 'r1',
  title: 'Перед деплоєм — 25 листопада',
  description: '',
  kind: 'run',
  templateId: 'c1',
  total: 8,
  done: 3,
  tags: []
}

export const RUN_DONE: Checklist = { ...RUN_IN_PROGRESS, id: 'r2', done: 8 }
export const RUN_EMPTY: Checklist = { ...RUN_IN_PROGRESS, id: 'r3', total: 0, done: 0 }

const item = (
  n: number,
  text: string,
  section: string,
  done: boolean,
  hint = ''
): ChecklistItem => ({
  id: `i${n}`,
  checklistId: 'r1',
  text,
  hint,
  section,
  done,
  position: n
})

export const ITEMS: ChecklistItem[] = [
  item(1, 'Прогнати unit-тести', 'Перед релізом', true),
  item(2, 'Оновити CHANGELOG', 'Перед релізом', true, 'Розділ «Виправлено» теж'),
  item(3, 'Перевірити міграції на копії бази', 'Перед релізом', false),
  item(4, 'Зібрати установник', 'Випуск', true),
  item(5, 'Опублікувати реліз на GitHub', 'Випуск', false, 'Лише після «заливай»'),
  item(6, 'Написати користувачам', '', false)
]

export const ITEMS_ALL_DONE: ChecklistItem[] = ITEMS.map((i) => ({ ...i, done: true }))
