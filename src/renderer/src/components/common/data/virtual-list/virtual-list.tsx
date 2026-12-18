import { useCallback, type ReactElement, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { cn } from '@/lib/utils'
import { ListEnd } from './list-end'
import { CollectionSkeleton } from './collection-skeleton'
import { listBoxClass, renderListFallback } from './list-fallback'
import {
  useEntering,
  useKeepPlace,
  useLoadMore,
  useScrollToActive,
  withEndRow
} from './use-virtual-rows'
import { useListScroller } from './use-list-scroller'
import { useListPlace } from './use-list-place'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'
import { LIST_ROW, NO_ITEMS, type InfiniteProps, type RowRender } from './virtual-list-model'
import { VirtualRow } from './virtual-row'

/**
 * Virtualized vertical list (TanStack Virtual) with dynamic row heights and infinite loading.
 * Owns its scroll container — give it a bounded height (flex-1/min-h-0 or h-…). Inside a Page that scrolls as one
 * (its header leaves the list too little height) the list follows the page's scroll instead; `ownScroll` keeps a
 * list with its own bounded height (inside a card) scrolling itself.
 */
export function VirtualList<T>({
  items: loaded,
  getKey,
  renderItem,
  estimateSize = LIST_ROW.height,
  gap = LIST_ROW.gap,
  overscan = 8,
  className,
  innerClassName,
  empty,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  error,
  onRetry,
  activeKey,
  ownScroll,
  placeOwner
}: {
  items: T[]
  getKey: (item: T, index: number) => string
  /** Keep it between renders (useCallback): see RowRender. */
  renderItem: RowRender<T>
  estimateSize?: number
  gap?: number
  overscan?: number
  className?: string
  innerClassName?: string
  empty?: ReactNode
  /** First page is loading: skeleton rows/cards of the real size instead of an empty state. */
  loading?: boolean
  ownScroll?: boolean
  /** The collection whose rows and tiles share a reading place (useListPlace). */
  placeOwner?: object
} & InfiniteProps): ReactElement {
  // The first page's skeleton: none for a quick load, and once seen it stays its minimum (the rows wait for it).
  const skeleton = useDelayedSkeleton(!!loading && !loaded.length)
  const items: T[] = skeleton ? NO_ITEMS : loaded
  const scroll = useListScroller(ownScroll)
  const count = withEndRow(items.length, items.length, hasMore)
  const entering = useEntering(items.slice(0, 12).map((it, i) => getKey(it, i)))
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual returns mutable functions by design
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scroll.page ?? scroll.boxRef.current,
    scrollMargin: scroll.margin,
    // Scrolled to a row (the open record, the reading place) it stops under the header stuck on top, not behind it.
    scrollPaddingStart: scroll.stick,
    estimateSize: () => estimateSize,
    overscan,
    gap,
    getItemKey: (index) => (index < items.length ? getKey(items[index], index) : '__loader__')
  })
  const virtualItems = virtualizer.getVirtualItems()
  const last = virtualItems[virtualItems.length - 1]

  useLoadMore(last, items.length, { hasMore, loadingMore, onLoadMore })

  const activeIndex = activeKey ? items.findIndex((it, i) => getKey(it, i) === activeKey) : -1
  const scrollTo = useCallback(
    (i: number) => virtualizer.scrollToIndex(i, { align: 'auto' }),
    [virtualizer]
  )
  useScrollToActive(activeKey, activeIndex, scrollTo)
  useKeepPlace(!!scroll.page, virtualizer.range?.startIndex ?? 0, (i) =>
    virtualizer.scrollToIndex(i, { align: 'start' })
  )
  useListPlace({
    virtualizer,
    kind: 'list',
    owner: placeOwner,
    enabled: !ownScroll,
    loaded: items.length > 0,
    holds: !activeKey,
    activeKey,
    keyOfRow: (i) => (i < items.length ? getKey(items[i], i) : undefined),
    rowOfKey: (key) => items.findIndex((it, i) => getKey(it, i) === key)
  })

  const fallback = renderListFallback({
    box: scroll.box,
    ownScroll,
    className,
    loading: skeleton,
    count: items.length,
    hasMore,
    error,
    onRetry,
    empty,
    skeleton: () => (
      <CollectionSkeleton
        shape={{ rows: { height: estimateSize, gap } }}
        className={innerClassName}
      />
    )
  })
  if (fallback) return fallback

  return (
    <div ref={scroll.box} className={listBoxClass(ownScroll, className)}>
      <div
        ref={scroll.inner}
        className={cn('relative w-full', innerClassName)}
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualItems.map((row) => (
          <div
            key={row.key}
            data-index={row.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 w-full"
            style={{ transform: `translateY(${row.start - scroll.margin}px)` }}
          >
            {row.index < items.length ? (
              // Inner wrapper animates: the outer one is positioned with transform by the virtualizer. data-row-key
              // lets a page find a row by record (focus the neighbour after «У кошик»).
              <div data-row-key={row.key} {...entering(row.index, String(row.key))}>
                <VirtualRow
                  item={items[row.index]}
                  active={row.key === activeKey}
                  render={renderItem}
                />
              </div>
            ) : (
              <ListEnd loading={!!hasMore} total={items.length} />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
