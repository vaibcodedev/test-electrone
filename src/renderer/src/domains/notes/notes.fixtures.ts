import type { Note } from '@shared/domain/notes'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const NOTE: Note = {
  ...ENTITY_BASE,
  id: 'n1',
  title: 'Нотатки з роботи над проєктом',
  body: '## План\n\n- Перенести **налаштування** в окремий модуль\n- Перевірити `міграції` перед релізом\n\nДокладніше в архітектурних нотатках.',
  folder: 'Робота',
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const NOTE_EMPTY: Note = {
  ...NOTE,
  id: 'n2',
  title: 'Порожня нотатка',
  body: '',
  folder: '',
  tags: []
}

export const NOTE_LONG: Note = {
  ...NOTE,
  id: 'n3',
  title: 'Дуже довга назва нотатки, яка не вміщується в один рядок списку й обрізається',
  body: 'Дуже довгий текст нотатки. '.repeat(40),
  folder: 'Дуже довга назва папки для перевірки',
  tags: SAMPLE_TAGS
}
