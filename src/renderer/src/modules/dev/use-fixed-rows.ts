import { useEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'

export interface FixedRows {
  /** First and last row index to render (inclusive); `end` < `start` when there are no rows. */
  start: number
  end: number
  /** Height of all rows together: the inner box the rows are positioned in. */
  total: number
}

/**
 * Windowing for rows of one fixed height inside a scroll box: the rows the box shows plus `overscan` on each side.
 * With one known height the window is plain arithmetic, so the result is a fresh value each render (safe to memoize,
 * unlike a virtualizer instance that mutates itself). The scroll position and the box height are read on scroll and
 * resize; flushSync renders the new window before the frame is painted, so scrolling never shows empty space.
 */
export function useFixedRows(
  scrollRef: RefObject<HTMLElement | null>,
  count: number,
  rowHeight: number,
  overscan: number
): FixedRows {
  const [viewport, setViewport] = useState({ top: 0, height: 0 })

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const read = (): void => {
      const next = { top: el.scrollTop, height: el.offsetHeight }
      flushSync(() =>
        setViewport((v) => (v.top === next.top && v.height === next.height ? v : next))
      )
    }
    // The observer also reports the first size right after observe().
    const resize = new ResizeObserver(read)
    resize.observe(el)
    el.addEventListener('scroll', read, { passive: true })
    return () => {
      resize.disconnect()
      el.removeEventListener('scroll', read)
    }
  }, [scrollRef])

  const last = count - 1
  // First row whose top is at or above the scroll position; last row that reaches the bottom edge.
  const first = Math.min(Math.max(Math.floor(viewport.top / rowHeight), 0), Math.max(last, 0))
  const lastShown = Math.min(
    Math.max(Math.ceil((viewport.top + viewport.height) / rowHeight) - 1, first),
    last
  )
  return {
    start: Math.max(first - overscan, 0),
    end: Math.min(lastShown + overscan, last),
    total: count * rowHeight
  }
}
