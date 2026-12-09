import {
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'
import { flushSync } from 'react-dom'
import { useVirtualizer } from '@tanstack/react-virtual'
import { cn } from '@/lib/utils'
import { DetailShownContext } from '@/components/layouts/master-detail'
import { CardSkeleton } from '@/components/common/feedback/card-skeleton'
import { Delayed } from '@/components/common/feedback/delayed'
import { ListEnd } from '../list-end'
import { ListError } from '../list-error'
import { useEntering, useKeepPlace, useScrollToActive } from '../use-virtual-rows'
import { useListScroller } from '../use-list-scroller'
import { useListPlace } from '../use-list-place'
import {
  END_NOTE_FROM,
  LANE_HANG,
  LIST_SKELETON_DELAY,
  type InfiniteProps
} from '../virtual-list-model'

/**
 * Virtualized responsive grid: column count follows the container width (minColumnWidth),
 * rows are virtualized. For galleries and card grids.
 */
export function VirtualGrid<T>({
  items,
  getKey,
  renderItem,
  minColumnWidth = 240,
  stackBesideDetail,
  rowHeight = 240,
  gap = 12,
  className,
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
  getKey: (item: T) => string
  renderItem: (item: T, index: number) => ReactNode
  minColumnWidth?: number
  /** One column while a record pane stands beside the grid (inside MasterDetail). */
  stackBesideDetail?: boolean
  /** Estimated row height (rows are measured after render). */
  rowHeight?: number
  gap?: number
  className?: string
  empty?: ReactNode
  /** First page is loading: skeleton rows/cards of the real size instead of an empty state. */
  loading?: boolean
  /** A grid with its own bounded height never follows the page's scroll (see VirtualList). */
  ownScroll?: boolean
  /** The collection whose rows and tiles share a reading place (useListPlace). */
  placeOwner?: object
} & InfiniteProps): ReactElement {
  const scroll = useListScroller(ownScroll)
  const scrollBox = scroll.box
  // The scroll container appears only after the first page (a skeleton is shown before): a plain ref +
  // effect ran while it was missing and never observed it, so every grid stayed at the initial 3 columns.
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null)
  const [fitting, setColumns] = useState(3)
  const detailShown = useContext(DetailShownContext)
  const stacked = !!stackBesideDetail && detailShown
  const columns = stacked ? 1 : fitting
  const fit = useCallback(
    (width: number) => setColumns(Math.max(1, Math.floor((width + gap) / (minColumnWidth + gap)))),
    [gap, minColumnWidth]
  )
  // Columns are counted as soon as the container exists (a ref runs in commit, before paint): waiting for
  // ResizeObserver drew a first frame of 3 columns, and the cards remounted and played their entrance twice.
  const setParent = useCallback(
    (el: HTMLDivElement | null) => {
      scrollBox(el)
      setScrollEl(el)
      if (!el) return
      const style = getComputedStyle(el)
      fit(el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
    },
    [fit, scrollBox]
  )

  useEffect(() => {
    if (!scrollEl) return
    // flushSync: the new width is on screen already — a later render painted a frame with the old column count
    // (one card across the whole page when the record pane closed).
    const ro = new ResizeObserver(([entry]) => flushSync(() => fit(entry.contentRect.width)))
    ro.observe(scrollEl)
    return () => ro.disconnect()
  }, [scrollEl, fit])

  const rows = Math.ceil(items.length / columns)
  const showEnd = !hasMore && items.length >= END_NOTE_FROM
  const count = rows + (hasMore || showEnd ? 1 : 0)
  const entering = useEntering(items.slice(0, 12).map((it) => getKey(it)))
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual returns mutable functions by design
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scroll.page ?? scroll.boxRef.current,
    scrollMargin: scroll.margin,
    // Scrolled to a row (the open record, the reading place) it stops under the header stuck on top, not behind it.
    scrollPaddingStart: scroll.stick,
    estimateSize: () => rowHeight,
    overscan: 3,
    gap
  })
  const virtualRows = virtualizer.getVirtualItems()
  const last = virtualRows[virtualRows.length - 1]

  useEffect(() => {
    if (last && last.index >= rows - 1 && hasMore && !loadingMore) onLoadMore?.()
  }, [last, rows, hasMore, loadingMore, onLoadMore])

  const activeIndex = activeKey ? items.findIndex((it) => getKey(it) === activeKey) : -1
  const scrollTo = useCallback(
    (i: number) => virtualizer.scrollToIndex(Math.floor(i / columns), { align: 'auto' }),
    [virtualizer, columns]
  )
  useScrollToActive(activeKey, activeIndex, scrollTo)
  useKeepPlace(!!scroll.page, virtualizer.range?.startIndex ?? 0, (row) =>
    virtualizer.scrollToIndex(row, { align: 'start' })
  )
  useListPlace({
    virtualizer,
    kind: 'grid',
    owner: placeOwner,
    enabled: !ownScroll,
    loaded: items.length > 0,
    holds: !activeKey,
    activeKey,
    keyOfRow: (row) => (row * columns < items.length ? getKey(items[row * columns]) : undefined),
    rowOfKey: (key) => {
      const i = items.findIndex((it) => getKey(it) === key)
      return i < 0 ? -1 : Math.floor(i / columns)
    }
  })

  if (loading && !items.length)
    return (
      <div
        ref={scrollBox}
        className={cn(
          'min-h-0 flex-1 overflow-hidden scrollbar-gutter-stable',
          !ownScroll && LANE_HANG,
          className
        )}
        aria-busy="true"
      >
        <Delayed delay={LIST_SKELETON_DELAY}>
          {/* Same column rule as the real grid (auto-fill by minColumnWidth), cards of the estimated row height. */}
          <div
            className="grid"
            style={{
              gap,
              gridTemplateColumns: stacked
                ? 'minmax(0, 1fr)'
                : `repeat(auto-fill, minmax(min(${minColumnWidth}px, 100%), 1fr))`
            }}
          >
            {Array.from({ length: 8 }, (_, i) => (
              <CardSkeleton key={i} height={rowHeight} />
            ))}
          </div>
        </Delayed>
      </div>
    )
  if (!items.length && !hasMore)
    return (
      // A flex column, so the empty state takes the free height and sits in the middle of it.
      <div
        ref={scrollBox}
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
    <div
      ref={setParent}
      className={cn(
        'min-h-0 flex-1 overflow-x-hidden overflow-y-auto',
        !ownScroll && LANE_HANG,
        className
      )}
    >
      <div
        ref={scroll.inner}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualRows.map((row) => {
          const start = row.index * columns
          const slice = items.slice(start, start + columns)
          return (
            <div
              key={row.key}
              data-index={row.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 grid w-full"
              style={{
                transform: `translateY(${row.start - scroll.margin}px)`,
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                gap
              }}
            >
              {row.index < rows ? (
                slice.map((item, i) => {
                  const key = getKey(item)
                  // The enter animation sits on the cell itself: the row carries the virtualizer's transform.
                  const e = entering(start + i, key)
                  return (
                    // min-w-0: a grid item never grows past its column (a long unbroken word used to push a card
                    // wider than the window); the card itself decides how to truncate.
                    // flex chain: the cell is stretched by the row, the card fills it — cards of a row are one height.
                    <div
                      key={key}
                      data-row-key={key}
                      className={cn('flex min-w-0 flex-col *:flex-1', e.className)}
                      style={e.style}
                    >
                      {renderItem(item, start + i)}
                    </div>
                  )
                })
              ) : (
                <ListEnd loading={!!hasMore} total={items.length} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
