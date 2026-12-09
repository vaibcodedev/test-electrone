import { useCallback, useRef, useState, type RefCallback } from 'react'
import { flushSync } from 'react-dom'

/**
 * Narrower than this the board header's actions with a worded view switch don't fit beside the name (1366 with the
 * AI chat, 960): the switch turns into icons and the row stays one line.
 */
export const NARROW_HEADER_PX = 860

/**
 * True while the header is narrower than NARROW_HEADER_PX — by its own width (the AI chat narrows the page, not the
 * window). The first report comes before the first paint and flushSync applies it in that frame: no flash of the
 * wrapped row. The header's width comes from the page, never from this mode, so the observer can't loop.
 */
export function useNarrowHeader(): [boolean, RefCallback<HTMLElement>] {
  const [narrow, setNarrow] = useState(false)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!el) return
    const ro = new ResizeObserver(() => {
      const next = el.getBoundingClientRect().width < NARROW_HEADER_PX
      flushSync(() => setNarrow(next))
    })
    ro.observe(el)
    observer.current = ro
  }, [])
  return [narrow, ref]
}
