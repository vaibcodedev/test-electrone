import { useContext, useState, type ReactElement, type ReactNode } from 'react'
import { DetailShownContext } from '@/components/layouts/master-detail'
import { showsTiles, type CollectionView } from '@/lib/ui/collection-view'
import { VirtualGrid } from '../virtual-grid'
import { VirtualList } from '../virtual-list'
import { useSwapFocus } from './use-swap-focus'
import type { RowRender } from '../virtual-list-model'

/** What a page's `useInfiniteApi` gives: the loaded records and the paging around them. */
export interface CollectionSource<T> {
  items: T[]
  isLoading: boolean
  isError: boolean
  hasMore: boolean
  loadingMore: boolean
  loadMore: () => void
  refetch: () => unknown
}

/**
 * One collection drawn as tiles (`VirtualGrid`) or as the list (`VirtualList`) — «Плитки / Список» of the page
 * (`useCollectionView`). Beside an open record it is always the list: the grid switches when MasterDetail's pane
 * really shows (DetailShownContext), not when `?open=` changes, so closing a record re-lays the cards once.
 * The same records, filters and paging in both; `tiles` and `rows` say only how one record looks and how tall.
 */
export function VirtualCollection<T>({
  view,
  source,
  getKey,
  empty,
  activeKey,
  tiles,
  rows,
  className
}: {
  view: CollectionView
  source: CollectionSource<T>
  getKey: (item: T) => string
  /** EmptyState / NoResults — the page decides when (`list.showEmpty`, not over a placeholder). */
  empty?: ReactNode
  activeKey?: string | null
  tiles: {
    /** Keep it between renders (useCallback): see RowRender. */
    render: RowRender<T>
    minColumnWidth: number
    /** The tiles' fixed height: every row of the grid is the same. */
    rowHeight: number
  }
  rows: { render: RowRender<T>; estimateSize: number; gap?: number }
  className?: string
}): ReactElement {
  const detailShown = useContext(DetailShownContext)
  // Tiles and rows are two lists: the one that mounts takes the reading place of the one that went (useListPlace).
  const [placeOwner] = useState(() => ({}))
  const tilesShown = showsTiles(view, detailShown)
  useSwapFocus(tilesShown, activeKey)
  const paging = {
    items: source.items,
    loading: source.isLoading,
    getKey,
    hasMore: source.hasMore,
    loadingMore: source.loadingMore,
    onLoadMore: source.loadMore,
    error: source.isError,
    onRetry: () => void source.refetch(),
    activeKey,
    empty,
    className,
    placeOwner
  }
  return tilesShown ? (
    <VirtualGrid
      {...paging}
      minColumnWidth={tiles.minColumnWidth}
      rowHeight={tiles.rowHeight}
      gap={12}
      renderItem={tiles.render}
    />
  ) : (
    <VirtualList
      {...paging}
      estimateSize={rows.estimateSize}
      gap={rows.gap}
      renderItem={rows.render}
    />
  )
}
