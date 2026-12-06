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
 * A text tile (RecordCard `stack`, density `compact`): columns from 248 px and one compact height for all — title
 * 2 lines, preview 3 lines (`textPreview`: lines kept, title not repeated), one bottom row of badges and the time
 * (`TextTileFooter`); nothing grows past it, so every row of the grid is the same. `card` is that height on the card
 * (180 px = `rowHeight`), `preview` the 3 lines, `tags` the tags that give way first in the bottom row.
 */
export const TEXT_TILE = {
  minColumnWidth: 248,
  rowHeight: 180,
  card: 'min-h-45',
  preview: 'mt-1.5 line-clamp-3 whitespace-pre-line wrap-anywhere',
  // The chips join the footer's `FitRow` one by one: a long name shortens, one without room leaves whole.
  tags: 'contents *:max-w-max *:grow *:basis-20'
} as const

/** Tiles are drawn only when chosen and no record pane stands beside them. */
export const showsTiles = (view: CollectionView, detailShown: boolean): boolean =>
  view === 'tiles' && !detailShown
