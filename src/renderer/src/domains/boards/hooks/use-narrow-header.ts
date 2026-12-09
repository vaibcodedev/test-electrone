import { useCallback, useRef, useState, type RefCallback } from 'react'
import { flushSync } from 'react-dom'

/** Narrower than this the actions with a worded view switch don't fit beside the board's name (1366 + the AI chat). */
export const WORDED_ROW_PX = 860
/**
 * …and narrower than this they don't fit even with an icon switch (a 960 window: the name keeps 14rem): the row
 * wraps anyway, so the switch keeps its words.
 */
export const ICON_ROW_PX = 736

/**
 * True while the view switch as icons keeps the board header one row: narrower than WORDED_ROW_PX, not narrower
 * than ICON_ROW_PX — by the header's own width (the AI chat narrows the page, not the window). The first report
 * comes before the first paint and flushSync applies it in that frame: no flash of the wrapped row. The header's
 * width comes from the page, never from this mode, so the observer can't loop.
 */
export function useNarrowHeader(): [boolean, RefCallback<HTMLElement>] {
  const [narrow, setNarrow] = useState(false)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!el) return
    const ro = new ResizeObserver(() => {
      const width = el.getBoundingClientRect().width
      const next = width < WORDED_ROW_PX && width >= ICON_ROW_PX
      flushSync(() => setNarrow(next))
    })
    ro.observe(el)
    observer.current = ro
  }, [])
  return [narrow, ref]
}
