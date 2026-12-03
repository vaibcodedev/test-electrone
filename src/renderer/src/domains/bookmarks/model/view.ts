import type { BookmarkSort, BookmarkStatus } from '@shared/domain/bookmarks'

/** «Плитки / Список» of the page in the UI store (`useCollectionView`). */
export const VIEW_KEY = 'bookmarks'

export const SORT_LABEL: Record<BookmarkSort, string> = {
  new: 'Нові',
  title: 'Назва',
  opened: 'Нещодавно відкриті'
}

/** The reading chips: «У читанні» (all of them) or one reading status. */
export type ReadingFilter = 'reading' | BookmarkStatus
