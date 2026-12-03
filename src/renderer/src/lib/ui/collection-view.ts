/**
 * «Плитки / Список» of a text-record collection (docs/design-system.md §10 «Плитки чи список»): the choice is kept
 * per page in the UI store (`views[pageKey]`), tiles by default. Tiles need the width, so beside an open record the
 * same records stand as the list.
 */
export const COLLECTION_VIEWS = ['tiles', 'list'] as const
export type CollectionView = (typeof COLLECTION_VIEWS)[number]

export const COLLECTION_VIEW_LABEL: Record<CollectionView, string> = {
  tiles: 'Плитки',
  list: 'Список'
}

/** A stored value back as a view: anything else (an old or hand-edited value) is the page's default. */
export function collectionView(
  stored: string | undefined,
  fallback: CollectionView = 'tiles'
): CollectionView {
  return (COLLECTION_VIEWS as readonly string[]).includes(stored ?? '')
    ? (stored as CollectionView)
    : fallback
}

/**
 * A text tile (RecordCard `stack`, density `compact`): columns from 248 px and one height for all — title 2 lines,
 * preview 4, one row of badges, the time; nothing grows past it, so every row of the grid is the same.
 * `card` is that height on the card (232 px = `rowHeight`), `preview` the 4 lines, `badges` one row that never wraps.
 */
export const TEXT_TILE = {
  minColumnWidth: 248,
  rowHeight: 232,
  card: 'min-h-58',
  preview: 'mt-1.5 line-clamp-4 wrap-anywhere',
  badges: 'flex-nowrap overflow-hidden',
  tags: 'min-w-0 shrink-[8] flex-nowrap overflow-hidden'
} as const

/** Tiles are drawn only when chosen and no record pane stands beside them. */
export const showsTiles = (view: CollectionView, detailShown: boolean): boolean =>
  view === 'tiles' && !detailShown
