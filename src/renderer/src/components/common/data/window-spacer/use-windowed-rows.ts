import {
  useCallback,
  useLayoutEffect,
  useReducer,
  useState,
  useSyncExternalStore,
  type RefCallback
} from 'react'
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect
} from '@tanstack/react-virtual'
import { usePageFrame } from '@/components/layouts/page'

/**
 * A list with up to this many rows is drawn whole, as ever: only a long one (a daily income waiting for its tick in
 * every day of the month, «Показати ще» on a long list) is cut to the rows near the screen.
 */
export const WINDOW_FROM = 50

/** Rows kept above and below the screen. */
const OVERSCAN = 12

/** The scroll areas a list inside a page can follow: the page's body, or a box that says so (a story). */
const SCROLLER = '[data-slot=page-body], [data-windowed-scroller]'

const NO_SUBSCRIPTION = (): void => undefined

/** Goes on a rendered row: the virtualizer measures it, so spacers stay as tall as the rows they stand for. */
export interface RowMeasure {
  ref: (el: HTMLElement | null) => void
  'data-index': number
}

export interface WindowedRow<T> {
  item: T
  /** Position among all the rows. */
  index: number
  key: string | number
  /** Absent while the list is drawn whole. */
  measure: RowMeasure | undefined
}

export interface WindowedRows<T> {
  /** On the element that holds the rows (a table's `<tbody>`, the list's box). */
  bodyRef: RefCallback<HTMLElement>
  rows: WindowedRow<T>[]
  /** Heights of the spacers before and after the rendered rows (0 while the list is drawn whole). */
  before: number
  after: number
}

export interface WindowOptions {
  /** Rows drawn whole up to this many (WINDOW_FROM). */
  from?: number
  overscan?: number
  /** The space between rows in the box (`gap-2` = 8): the spacers leave it out, the box adds it back. */
  gap?: number
}

/**
 * The row's own height, not rounded to a pixel as TanStack does (a rounding error per row adds up over a hundred rows).
 * A row with no height yet (it unfolds from zero, or is not laid out) says nothing: the estimate stands in, a zero left in
 * the cache of a row that then leaves the window would shrink the spacer for good.
 */
const measureRow = (
  el: HTMLElement,
  entry: ResizeObserverEntry | undefined,
  instance: Virtualizer<HTMLElement, HTMLElement>
): number => {
  const height = entry?.borderBoxSize[0]?.blockSize ?? el.getBoundingClientRect().height
  return height > 0 ? height : instance.options.estimateSize(instance.indexFromElement(el))
}

const average = (sizes: Map<unknown, number>, fallback: number): number => {
  if (!sizes.size) return fallback
  let sum = 0
  for (const size of sizes.values()) sum += size
  return sum / sizes.size
}

/**
 * Windowing for a long list of rows: only the rows near the screen are rendered, a spacer (`WindowSpacer`) before and
 * after stands for the rest. For the rows of an ordinary table (auto layout, whatever the columns do at the card's
 * width) and for a column of cards. The list follows the page's scroll — the page as one area or its body. Row
 * heights are measured (a row that wraps in a narrow card is counted right); `estimate` is for the first render,
 * then the average of the measured ones stands in for the rest. Pass a stable array (memoised or a constant).
 *
 * Built on TanStack's `Virtualizer` rather than its `useVirtualizer` hook: the hook returns mutable functions and the
 * React Compiler lint warns about every call of it (and `eslint-disable` is not allowed in new code).
 */
export function useWindowedRows<T>(
  items: readonly T[],
  getKey: (item: T, index: number) => string | number,
  estimate: number,
  { from = WINDOW_FROM, overscan = OVERSCAN, gap = 0 }: WindowOptions = {}
): WindowedRows<T> {
  const frame = usePageFrame()
  const [body, setBody] = useState<HTMLElement | null>(null)
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  const found = body?.closest<HTMLElement>(SCROLLER) ?? null
  const scroller = frame?.whole ? frame.scroller : (found ?? frame?.scroller ?? null)
  const windowed = !!scroller && items.length > from

  // How far down the scroll area the rows start. Read from the DOM as an external store: it changes when what is above
  // the list grows (a card above unfolds), which does not render this component.
  const subscribe = useCallback(
    (changed: () => void): (() => void) => {
      if (!scroller || !windowed) return NO_SUBSCRIPTION
      const ro = new ResizeObserver(changed)
      ro.observe(scroller)
      for (const child of scroller.children) ro.observe(child)
      return () => ro.disconnect()
    },
    [scroller, windowed]
  )
  const margin = useSyncExternalStore(subscribe, () =>
    windowed && body && scroller
      ? Math.round(
          body.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top +
            scroller.scrollTop
        )
      : 0
  )

  const [virtualizer] = useState(
    () =>
      new Virtualizer<HTMLElement, HTMLElement>({
        count: 0,
        getScrollElement: () => null,
        estimateSize: () => estimate,
        observeElementRect,
        observeElementOffset,
        scrollToFn: elementScroll,
        onChange: () => rerender()
      })
  )
  const size = average(virtualizer.itemSizeCache, estimate)
  virtualizer.setOptions({
    count: windowed ? items.length : 0,
    getScrollElement: () => scroller,
    estimateSize: () => size,
    measureElement: measureRow,
    overscan,
    gap,
    scrollMargin: margin,
    initialRect: { width: 0, height: scroller?.clientHeight ?? 0 },
    getItemKey: (i) => getKey(items[i], i),
    observeElementRect,
    observeElementOffset,
    scrollToFn: elementScroll,
    onChange: () => rerender()
  })
  useLayoutEffect(() => virtualizer._didMount(), [virtualizer])
  useLayoutEffect(() => virtualizer._willUpdate())

  // The box the rows go into is not there on the first pass, so the scroll area and the offset are not known: rows
  // drawn now would be the wrong ones (and measured, and left in the cache). The ref sets the box before the paint.
  if (!body && items.length > from) return { bodyRef: setBody, rows: [], before: 0, after: 0 }
  if (!windowed)
    return {
      bodyRef: setBody,
      rows: items.map((item, index) => ({
        item,
        index,
        key: getKey(item, index),
        measure: undefined
      })),
      before: 0,
      after: 0
    }
  const virtual = virtualizer.getVirtualItems()
  const first = virtual[0]
  const last = virtual[virtual.length - 1]
  return {
    bodyRef: setBody,
    rows: virtual.map((v) => ({
      item: items[v.index],
      index: v.index,
      key: v.key as string | number,
      measure: { ref: virtualizer.measureElement, 'data-index': v.index }
    })),
    // Each spacer sits one gap away from its neighbouring row: that gap is already counted in the box.
    before: first ? Math.max(0, first.start - margin - gap) : 0,
    after: last ? Math.max(0, virtualizer.getTotalSize() - (last.end - margin) - gap) : 0
  }
}
