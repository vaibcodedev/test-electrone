import type { BaseKeys } from '@/api/query'

/**
 * Page skeletons that repeat the real layout of each page type (docs/design-system.md → Загрузка и скелетоны).
 * The route declares its kind via `handle: { skeleton }` in its domain manifest (domains/<d>/index.ts);
 * app-shell picks it for the Suspense fallback. When it shows and how long it stays — lib/motion/skeleton-timing.ts.
 */
export type SkeletonKind =
  'list' | 'grid' | 'board' | 'calendar' | 'dashboard' | 'overview' | 'form' | 'detail' | 'focus'

export const SKELETON_KINDS: readonly SkeletonKind[] = [
  'list',
  'grid',
  'board',
  'calendar',
  'dashboard',
  'overview',
  'form',
  'detail',
  'focus'
]

/**
 * What the toolbar of a list page (FilterBar) holds: `add` — the quick-add field first, `chips` stubs (0 — only the
 * search) and TagFilter; `search: false` — a toolbar with the field alone («Сайти вакансій», «Мітки»).
 */
export interface SkeletonFilters {
  add?: boolean
  chips?: number
  tags?: boolean
  search?: false
  /** The filters keep their place unseen, the field stays: an empty base has nothing to filter (FilterBar `emptyBase`). */
  hidden?: boolean
}

/**
 * What the page's PageHeader holds besides the title, so its stub has the same height: `subtitle` — the line under
 * the title (false on the finance hub, where no tab has one), `actions` — buttons on the right of the title row,
 * `stats` — the summary tiles.
 */
export interface SkeletonHeader {
  subtitle?: boolean
  actions?: number
  /** The record's own header of a board (BoardHeaderStub): a name of up to two lines, its controls beside it. */
  record?: boolean
  /** A row of low summary tiles under the title (StatTileRow of `compact` tiles: «Клієнти й проєкти», «Борги»). */
  stats?: 2 | 3 | 4
  /**
   * The tiles give their height to a record open beside the list (`?open=`) on a short window, as the page does
   * (SHORT_WINDOW_HIDDEN, «Борги»): a record opened by a link starts in the same place.
   */
  statsYieldOpen?: boolean
  /**
   * Rows between the title and the filter row: a count of `h-8` controls (the collections strip of «Галерея») or
   * their heights (the day's panel and the add-word field of «Англійська»).
   */
  bands?: number | readonly number[]
}

/**
 * The list region of a collection page (`list` / `grid`): what its VirtualList (`rows`: `estimateSize`, `gap`) or
 * VirtualGrid (`tiles`: `minColumnWidth`, `rowHeight`, `gap`) draws while loading — the page passes the same
 * constants to the list. `viewKey` — the page's «Плитки / Список» key in the UI store (tiles unless the list was
 * chosen). The quick-add field is not here: it is in the toolbar (`filters.add`).
 */
export interface SkeletonCollection {
  rows?: { height: number; gap?: number }
  tiles?: { minColumnWidth: number; rowHeight: number; gap?: number }
  viewKey?: string
}

/**
 * One card of a page made of cards (`overview`, `form`): `span` — its share of the row (`fr`), `height` — its height
 * in the usual state at 1440 px (cards follow their content, there is no token for it; 0 — empty room, as beside a
 * narrow column), `then` — the heights of cards stacked under it in the same column, `space` — the room above its row
 * when it is not the usual 12px (sections of a record page: given by the first block of the row).
 */
export interface SkeletonBlock {
  span: number
  height: number
  then?: readonly number[]
  space?: number
}

/**
 * The shape a route promises before its page arrives (route `handle`), drawn by the route skeleton and by the page's
 * own PageSkeleton alike: the stub of its header, the hub tab row (`hub`), the filter row (`filters`; none without
 * it), the list region (`list`) or the rows of cards under the header (`blocks`, 12px apart like PageGrid; on a
 * record page — its body under the actions row).
 */
export interface SkeletonShape {
  filters?: SkeletonFilters
  header?: SkeletonHeader
  hub?: string
  list?: SkeletonCollection
  blocks?: readonly (readonly SkeletonBlock[])[]
  /** A record page without the usual column of fields on the right (`detail`: the component's own panel). */
  aside?: false
  /** The room between the cards of `blocks` when it is not PageGrid's 12px (`gap-4` of a two-column form: 16). */
  gap?: number
  /** Kanban columns (`board`): their width, and `fill` — they reach the page's bottom instead of their cards'. */
  columns?: { width: number; fill?: boolean }
  /**
   * The collections the page shows (`DashboardData.counts`): when all of them count 0, the page opens on its empty
   * state at once (useBaseEmpty + `emptyBaseOptions` / `useInfiniteApi({ empty })`), and its skeleton is `empty`.
   */
  base?: BaseKeys
  /**
   * What differs over an empty base (emptyBaseShape: by default the header and the toolbar — its quick-add field, the
   * filters' place unseen — no body stubs): `blocks` of an overview whose cards show their empty lines, a header without
   * its summary tiles.
   */
  empty?: Omit<SkeletonShape, 'base' | 'empty'>
}

/** `blocks` of `n` equal cards `height` px high in one row (tiles of a summary row). */
export const blockRow = (n: number, height: number, span = 1): SkeletonBlock[] =>
  Array.from({ length: n }, () => ({ span, height }))

/**
 * The shape over an empty base: the header and the toolbar (the quick-add field, the filters' place kept unseen), with
 * `empty` laid over it (the cards of an overview, a header without its summary tiles).
 */
export function emptyBaseShape({ empty, ...shape }: SkeletonShape): SkeletonShape {
  return {
    header: shape.header,
    hub: shape.hub,
    filters: shape.filters && { ...shape.filters, hidden: true },
    gap: shape.gap,
    ...empty
  }
}

/** `header: false` — BodySkeleton: the page has already drawn its PageHeader, only the body is loading. */
export type SkeletonLayoutProps = { shape?: SkeletonShape; header?: boolean }
