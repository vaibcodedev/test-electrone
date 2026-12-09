import { useCallback, useLayoutEffect, useState, type RefCallback } from 'react'
import { usePageFrame } from './page-frame'

/** Room over the filter row while it stays on top: the row doesn't touch the page's edge. */
export const STICK_GAP_PX = 16

/**
 * The page header's place while the page scrolls as one (page-model.ts): the header sticks with a negative `top`,
 * so the title, the tiles and the rest above its filter row (FilterBar, `data-slot=filter-bar`) scroll away and the
 * row with the search stays under the page's top edge. `top` is null while the list scrolls itself (the header
 * stands still then) or when the header has no filter row. The staying strip goes to the page (PageFrame.stick):
 * a list scrolled to a row, or a field focused by Tab, stops under it, not behind it.
 */
export function usePageStick(): { ref: RefCallback<HTMLElement>; top: number | null } {
  const frame = usePageFrame()
  const whole = !!frame?.whole
  const setStick = frame?.setStick
  const [el, setEl] = useState<HTMLElement | null>(null)
  const ref = useCallback((node: HTMLElement | null) => setEl(node), [])
  const [top, setTop] = useState<number | null>(null)

  useLayoutEffect(() => {
    if (!el || !whole) return
    const measure = (): void => {
      const bar = el.querySelector<HTMLElement>('[data-slot=filter-bar]')
      if (!bar) {
        setTop(null)
        setStick?.(0)
        return
      }
      // By the boxes, not offsetTop: the bar may sit in a positioned wrapper. Both move together while stuck.
      const away = Math.max(
        0,
        Math.round(bar.getBoundingClientRect().top - el.getBoundingClientRect().top - STICK_GAP_PX)
      )
      setTop(-away)
      setStick?.(Math.round(el.offsetHeight - away))
    }
    // The observer's first report comes before the first paint: no frame with the whole header in the way. Then the
    // header grows or shrinks (tiles loaded, chips wrapped), and the row may come later than the header (the
    // filters wait for their data).
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const mo = new MutationObserver(measure)
    mo.observe(el, { childList: true, subtree: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
      setStick?.(0)
    }
  }, [el, whole, setStick])

  return { ref, top: whole ? top : null }
}
