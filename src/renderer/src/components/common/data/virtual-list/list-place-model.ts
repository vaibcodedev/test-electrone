/** Tiles or rows: a place inside a row means something only between the same kind. */
export type PlaceKind = 'grid' | 'list'

/** The record first on screen and how far the list is scrolled past its top. */
export interface ListPlace {
  key: string
  offset: number
  /** The collection the list belonged to: tiles and rows of one page share it (VirtualCollection). */
  owner: object | null
  /** The record open last while it was on screen: kept in view by the rows of the other kind that come back. */
  seen?: string | null
}

/** The places of one route: tiles and rows each keep their own, `last` — which of them unmounted last. */
export interface RoutePlaces {
  grid?: ListPlace
  list?: ListPlace
  last: PlaceKind
}

/** What a list mounting as `kind` restores. */
export interface PlaceChoice {
  place: ListPlace
  /** The offset inside the row applies (the same kind of rows). */
  exact: boolean
  /**
   * The rows of the other kind were looked at last (the list beside a record, then Esc): the tiles go back to their
   * own place only if this record (the one open last, else the list's first) is in view there, else to it.
   */
  mustShow: string | null
}

/** How long a restored place is held while the rows get measured and the page above the list settles. */
export const SETTLE_MS = 700
/** The person scrolls by these: a restored place stops holding at once. */
export const USER_SCROLL = ['wheel', 'pointerdown', 'keydown', 'touchstart'] as const

/** Places of the lists by route path: kept while the app runs, as the browser keeps a page's scroll. */
export const listPlaces = new Map<string, RoutePlaces>()

/**
 * The place a list mounting as `kind` goes back to; `usable` — a place of this collection (or any, after «Назад»).
 * The newest one wins: its own kind's exactly; the other kind's from its first record, unless its own kind's place
 * shows that record too.
 */
export function choosePlace(
  entry: RoutePlaces | undefined,
  kind: PlaceKind,
  usable: (p: ListPlace) => boolean
): PlaceChoice | null {
  if (!entry) return null
  const ok = (p: ListPlace | undefined): ListPlace | undefined => (p && usable(p) ? p : undefined)
  const own = ok(entry[kind])
  const other = ok(entry[kind === 'grid' ? 'list' : 'grid'])
  if (entry.last === kind || !other) return own ? { place: own, exact: true, mustShow: null } : null
  return own
    ? { place: own, exact: true, mustShow: other.seen ?? other.key }
    : { place: other, exact: false, mustShow: null }
}

/**
 * The first row still on screen at `scrollOffset` (the scroller's top; row starts include the list's margin on the
 * page) and the record it starts with. null — the list is at its top (nothing to restore).
 */
export function placeAt(
  scrollOffset: number,
  rows: readonly { index: number; start: number; end: number }[],
  keyOfRow: (row: number) => string | undefined
): { key: string; offset: number } | null {
  const first = rows.find((r) => r.end > scrollOffset)
  if (!first || (first.index === 0 && scrollOffset <= first.start)) return null
  const key = keyOfRow(first.index)
  return key === undefined ? null : { key, offset: Math.max(0, scrollOffset - first.start) }
}
