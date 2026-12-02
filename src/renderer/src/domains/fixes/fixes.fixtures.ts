import type { Fix } from '@shared/domain/fixes'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const FIX: Fix = {
  ...ENTITY_BASE,
  id: 'f1',
  title: 'Порожнє вікно після збірки на Windows',
  errorText: 'Error: Cannot read properties of null (reading useState)\n  at Dispatcher',
  cause: 'Дві копії React через різний регістр літери диска.',
  solution: 'Збирати лише через npm-скрипти, які нормалізують шлях.',
  context: 'electron-vite',
  resolved: true,
  projectId: null,
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const FIX_OPEN: Fix = { ...FIX, id: 'f2', resolved: false, solution: '', cause: '' }

export const FIX_EMPTY: Fix = {
  ...FIX,
  id: 'f3',
  title: 'Без деталей',
  errorText: '',
  cause: '',
  solution: '',
  context: '',
  resolved: false,
  tags: []
}

export const FIX_LONG: Fix = {
  ...FIX,
  id: 'f4',
  title: 'Дуже довга назва помилки, що не вміщується в один рядок списку й має бути обрізана',
  errorText: 'TypeError: '.concat('дуже довге повідомлення про помилку '.repeat(8)),
  context: 'Дуже довгий контекст виникнення помилки',
  resolved: false,
  tags: SAMPLE_TAGS
}
