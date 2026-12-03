import type { Bookmark } from '@shared/domain/bookmarks'
import { DAY, T0 } from '@/lib/storybook/seed-queries'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const BOOKMARK: Bookmark = {
  ...ENTITY_BASE,
  id: 'b1',
  title: 'Container Queries: повний посібник',
  url: 'https://developer.mozilla.org/docs/Web/CSS/CSS_containment/Container_queries',
  kind: 'docs',
  description: 'Як працюють контейнерні запити: синтаксис, одиниці cqi, іменовані контейнери.',
  siteName: 'MDN Web Docs',
  faviconPath: null,
  imagePath: null,
  imageCustom: false,
  reading: true,
  lastOpenedAt: null,
  metaFetchedAt: T0,
  status: 'in_progress',
  progress: 45,
  rating: 0,
  notes: 'Дочитати розділ про **named containers**.',
  finishedAt: null,
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const BOOKMARK_QUEUE: Bookmark = {
  ...BOOKMARK,
  id: 'b2',
  title: 'Огляд нових можливостей Vite',
  kind: 'video',
  status: 'queue',
  progress: 0,
  notes: '',
  tags: []
}

export const BOOKMARK_DONE: Bookmark = {
  ...BOOKMARK,
  id: 'b3',
  kind: 'course',
  status: 'done',
  progress: 100,
  rating: 4,
  finishedAt: T0 - 3 * DAY
}

export const BOOKMARK_LONG: Bookmark = {
  ...BOOKMARK,
  id: 'b4',
  title: 'Дуже довга назва закладки, що не вміщується в один рядок і має бути обрізана трикрапкою',
  notes: 'Дуже довга нотатка до закладки. '.repeat(20),
  status: 'dropped',
  tags: SAMPLE_TAGS
}

/** A plain saved link: not being read, the site gave nothing yet (letter tile, the host as its name). */
export const BOOKMARK_PLAIN: Bookmark = {
  ...BOOKMARK,
  id: 'b5',
  title: 'github.com',
  url: 'https://github.com/vitejs/vite',
  kind: 'repo',
  description: '',
  siteName: null,
  reading: false,
  metaFetchedAt: null,
  status: 'queue',
  progress: 0,
  notes: '',
  tags: []
}
