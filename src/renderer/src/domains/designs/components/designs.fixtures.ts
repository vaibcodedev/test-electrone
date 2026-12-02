import { PALETTE } from '@shared/colors'
import type { Design, Moodboard, MoodboardDetails } from '@shared/domain/designs'

const NOW = Date.now()
const DAY = 86_400_000
const entity = { createdAt: NOW - 12 * DAY, updatedAt: NOW - DAY, deletedAt: null }

export const COLORS = ['#1f2a44', '#e8d5b7', '#d95d39', '#7a9e7e', '#f4f1de', '#3d405b']

/** Images are not available in the catalogue (files live in the app's data folder): tiles show their empty picture. */
export const DESIGN: Design = {
  ...entity,
  id: 'd1',
  title: 'Лендінг Bloom Store',
  kind: 'landing',
  sourceUrl: 'https://bloom.example/',
  notes: 'Подобається **великий заголовок** і спокійна палітра.',
  colors: COLORS,
  imagePath: 'designs/bloom.png',
  imageWidth: 1440,
  imageHeight: 3200,
  imageBytes: 1_480_000,
  tags: [{ id: 't1', name: 'Лендінг', color: PALETTE[3], createdAt: 1 }]
}

/** An untitled screenshot without palette, source or tags. */
export const DESIGN_BARE: Design = {
  ...DESIGN,
  id: 'd2',
  title: '',
  kind: 'other',
  sourceUrl: '',
  notes: '',
  colors: [],
  imagePath: null,
  imageWidth: null,
  imageHeight: null,
  imageBytes: null,
  tags: []
}

export const DESIGN_VIDEO: Design = {
  ...DESIGN,
  id: 'd3',
  title: 'Анімація переходу',
  kind: 'app',
  imagePath: 'designs/transition.mp4',
  colors: COLORS.slice(0, 3)
}

export const DESIGN_HUGE: Design = {
  ...DESIGN,
  id: 'd4',
  title: 'Дуже довга назва дизайну, що перевіряє обрізання тексту на плитці галереї. '.repeat(2),
  notes: 'Довга нотатка. '.repeat(80)
}

export const DESIGNS: Design[] = [DESIGN, DESIGN_BARE, DESIGN_VIDEO, DESIGN_HUGE].map((d, i) => ({
  ...d,
  id: `d${i + 1}`
}))

export const MOODBOARD: Moodboard = {
  ...entity,
  id: 'm1',
  title: 'Інтернет-магазини',
  description: 'Приклади каталогів і карток товару.',
  color: PALETTE[3],
  itemCount: 14,
  previewPaths: ['designs/a.png', 'designs/b.png', 'designs/c.png', 'designs/d.png'],
  favorite: true,
  tags: []
}

export const MOODBOARD_EMPTY: Moodboard = {
  ...MOODBOARD,
  id: 'm2',
  title: 'Нова добірка',
  description: '',
  color: null,
  itemCount: 0,
  previewPaths: [],
  favorite: false
}

export const MOODBOARD_LONG: Moodboard = {
  ...MOODBOARD,
  id: 'm3',
  title: 'Дуже довга назва добірки, яка не вміщується в плитку рядка',
  itemCount: 2,
  previewPaths: ['designs/a.png', 'designs/b.png'],
  favorite: false
}

export const MOODBOARDS: Moodboard[] = [MOODBOARD, MOODBOARD_LONG, MOODBOARD_EMPTY]

export const MOODBOARD_DETAILS: MoodboardDetails = { ...MOODBOARD, designs: DESIGNS }
