import type { BookmarkSort, BookmarkStatus } from '@shared/domain/bookmarks'

/** «Плитки» or «Список», remembered per module in the UI store. */
export const BOOKMARK_VIEWS = ['tiles', 'list'] as const
export type BookmarkView = (typeof BOOKMARK_VIEWS)[number]
export const VIEW_KEY = 'bookmarks'
export const isBookmarkView = (v: string | undefined): v is BookmarkView =>
  (BOOKMARK_VIEWS as readonly string[]).includes(v ?? '')

export const SORT_LABEL: Record<BookmarkSort, string> = {
  new: 'Нові',
  title: 'Назва',
  opened: 'Нещодавно відкриті'
}

/** The reading chips: «У читанні» (all of them) or one reading status. */
export type ReadingFilter = 'reading' | BookmarkStatus
