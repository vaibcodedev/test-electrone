/**
 * Entrance motion for list rows: rows that are new among the list's leading items (first load, new search,
 * another filter) fade up one after another; rows that stayed (a neighbour deleted, a search narrowed) don't
 * replay it, and rows that mount later while scrolling appear instantly, so scrolling never feels sluggish.
 */
export const ENTER_WINDOW_MS = 600
/** Lists shorter than this don't need an "end of list" note. */
export const END_NOTE_FROM = 20
/** How long the first-page skeleton waits before it shows (no one-frame flash). */
export const LIST_SKELETON_DELAY = 150

/** Keys of `keys` missing from `before`, each with its order among the new ones (the cascade delay). */
export function freshKeys(keys: string[], before: string[]): Map<string, number> {
  const old = new Set(before)
  const fresh = new Map<string, number>()
  for (const k of keys) if (!old.has(k)) fresh.set(k, fresh.size)
  return fresh
}

export const NONE_FRESH = new Map<string, number>()

/** What VirtualList and VirtualGrid share: paging, the failed state and the open record. */
export interface InfiniteProps {
  /** More pages can be loaded. */
  hasMore?: boolean
  loadingMore?: boolean
  /** Called when the last rendered row comes into view. */
  onLoadMore?: () => void
  /** The list request failed: an error with «Повторити» instead of `empty`. */
  error?: boolean
  onRetry?: () => void
  /** Key of the open record (`?open=`): scrolled into view when it changes. */
  activeKey?: string | null
}
