import type { ReactNode } from 'react'

/**
 * Entrance motion for list rows: rows that are new among the list's leading items (first load, new search,
 * another filter) fade up one after another; rows that stayed (a neighbour deleted, a search narrowed) don't
 * replay it, and rows that mount later while scrolling appear instantly, so scrolling never feels sluggish.
 */
export const ENTER_WINDOW_MS = 600
/** Lists shorter than this don't need an "end of list" note. */
export const END_NOTE_FROM = 20

/** No rows yet: what a list draws from while its first page's skeleton is on screen. */
export const NO_ITEMS: never[] = []

/** VirtualList's own defaults: a row's estimated height and the gap between rows. */
export const LIST_ROW = { height: 64, gap: 6 } as const

/**
 * What a collection's first-page skeleton repeats: VirtualList rows (`estimateSize`, `gap`) or VirtualGrid tiles
 * (`minColumnWidth`, `rowHeight`, `gap`; `stacked` — one column beside an open record).
 */
export type CollectionShape =
  | { rows: { height: number; gap: number } }
  | { tiles: { minColumnWidth: number; rowHeight: number; gap: number; stacked?: boolean } }

/** Stubs of `step` px that fill the window along `axis` (one more: the box clips what doesn't fit). */
export function stubCount(step: number, axis: 'x' | 'y' = 'y'): number {
  const room =
    typeof window === 'undefined' ? 900 : axis === 'y' ? window.innerHeight : window.innerWidth
  return Math.max(1, Math.ceil(room / Math.max(1, step)) + (axis === 'y' ? 1 : 0))
}

/**
 * A list that scrolls on the page hangs its scrollbar lane (8px, globals.css) in the padding on its right: the rows
 * end where the page header ends, not 8px short of it (docs/design-system.md §4). A list in a card with its own
 * height (`ownScroll`) keeps the lane inside. A caller that gives the list ring room (`px-1`) hangs 4px more:
 * `-ml-1 -mr-3 px-1`.
 */
export const LANE_HANG = '-mr-2'

/** Keys of `keys` missing from `before`, each with its order among the new ones (the cascade delay). */
export function freshKeys(keys: string[], before: string[]): Map<string, number> {
  const old = new Set(before)
  const fresh = new Map<string, number>()
  for (const k of keys) if (!old.has(k)) fresh.set(k, fresh.size)
  return fresh
}

export const NONE_FRESH = new Map<string, number>()

/**
 * How one record of a list or grid looks; `active` — it is the open one (`activeKey`). A row draws again only when its
 * record, its `active` or this function change (VirtualRow is memo): a page that keeps the function (useCallback, the
 * open record read from `active`, not from `?open=`) re-renders two rows on opening another record, not all of them.
 */
export type RowRender<T> = (item: T, active: boolean) => ReactNode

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
