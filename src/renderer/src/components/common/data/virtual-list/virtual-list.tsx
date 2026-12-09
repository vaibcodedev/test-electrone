import { useCallback, useEffect, type ReactElement, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { cn } from '@/lib/utils'
import { Delayed } from '@/components/common/feedback/delayed'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'
import { ListEnd } from './list-end'
import { ListError } from './list-error'
import { useEntering, useKeepPlace, useScrollToActive } from './use-virtual-rows'
import { useListScroller } from './use-list-scroller'
import { useListPlace } from './use-list-place'
import {
  END_NOTE_FROM,
  LANE_HANG,
  LIST_SKELETON_DELAY,
  type InfiniteProps
} from './virtual-list-model'

/**
 * Virtualized vertical list (TanStack Virtual) with dynamic row heights and infinite loading.
 * Owns its scroll container — give it a bounded height (flex-1/min-h-0 or h-…). Inside a Page that scrolls as one
 * (its header leaves the list too little height) the list follows the page's scroll instead; `ownScroll` keeps a
 * list with its own bounded height (inside a card) scrolling itself.
 */
export function VirtualList<T>({
  items,
  getKey,
  renderItem,
  estimateSize = 64,
  gap = 6,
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
  renderItem: (item: T, index: number) => ReactNode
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
  const scroll = useListScroller(ownScroll)
  // Last row: "loading more" while pages remain, «Усього N записів» once a long list is complete.
  const showEnd = !hasMore && items.length >= END_NOTE_FROM
  const count = items.length + (hasMore || showEnd ? 1 : 0)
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

  useEffect(() => {
    if (last && last.index >= items.length - 1 && hasMore && !loadingMore) onLoadMore?.()
  }, [last, items.length, hasMore, loadingMore, onLoadMore])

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

  // scrollbar-gutter: the skeleton keeps the 8px the list keeps for its scrollbar, so the right edge doesn't jump.
  if (loading && !items.length)
    return (
      <div
        ref={scroll.box}
        className={cn(
          'min-h-0 flex-1 overflow-hidden scrollbar-gutter-stable',
          !ownScroll && LANE_HANG,
          className
        )}
        aria-busy="true"
      >
        <Delayed delay={LIST_SKELETON_DELAY}>
          <div className={cn('flex flex-col', innerClassName)} style={{ gap }}>
            {Array.from({ length: 8 }, (_, i) => (
              <RowSkeleton key={i} height={estimateSize} />
            ))}
          </div>
        </Delayed>
      </div>
    )
  if (!items.length && !hasMore)
    return (
      // A flex column, so the empty state takes the free height and sits in the middle of it.
      <div
        ref={scroll.box}
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-y-auto',
          !ownScroll && LANE_HANG,
          className
        )}
      >
        {error ? <ListError onRetry={onRetry} /> : empty}
      </div>
    )

  return (
    // overflow-x-hidden: overflow-y:auto alone turns x into auto too, and a too-wide row gave a horizontal bar.
    <div
      ref={scroll.box}
      className={cn(
        'min-h-0 flex-1 overflow-x-hidden overflow-y-auto',
        !ownScroll && LANE_HANG,
        className
      )}
    >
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
                {renderItem(items[row.index], row.index)}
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
