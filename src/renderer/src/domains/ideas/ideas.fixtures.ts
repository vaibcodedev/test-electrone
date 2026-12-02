import type { Idea } from '@shared/domain/ideas'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const IDEA: Idea = {
  ...ENTITY_BASE,
  id: 'i1',
  title: 'Темна тема для розширення браузера',
  body: 'Підхоплювати тему системи й зберігати вибір у налаштуваннях.',
  status: 'planned',
  impact: 3,
  boardId: null,
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const IDEA_INBOX: Idea = {
  ...IDEA,
  id: 'i2',
  title: 'Нова ідея',
  body: '',
  status: 'inbox',
  impact: 0,
  tags: []
}

export const IDEA_ON_BOARD: Idea = {
  ...IDEA,
  id: 'i3',
  status: 'in_progress',
  impact: 5,
  boardId: 'b1'
}

export const IDEA_DROPPED: Idea = { ...IDEA, id: 'i4', status: 'dropped', impact: 1 }

export const IDEA_LONG: Idea = {
  ...IDEA,
  id: 'i5',
  title:
    'Дуже довга назва ідеї, яка розтягується на кілька рядків і перевіряє обрізання у списку ідей, навіть якщо тексту дуже багато',
  tags: SAMPLE_TAGS
}
