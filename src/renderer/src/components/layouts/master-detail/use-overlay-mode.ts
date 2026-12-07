import { useCallback, useRef, useState, type RefCallback, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { OVERLAY_BELOW } from './master-detail-model'

/**
 * True while the group is too narrow for the list and a record side by side (a small window, the AI chat open):
 * by the group's own width, not the window's. The returned ref goes on the group (it also fills `groupRef`). The
 * observer's first report comes after layout and before the first paint, and flushSync applies it in that frame, so
 * a page opened with ?open= never shows the squeezed pair. The group's width comes from its parent, never from
 * this mode, so the observer can't loop.
 */
export function useOverlayMode(
  groupRef: RefObject<HTMLDivElement | null>
): [boolean, RefCallback<HTMLDivElement>] {
  const [overlay, setOverlay] = useState(false)
  const observerRef = useRef<ResizeObserver | null>(null)
  // Disconnects on null, not in a returned cleanup: the panel library merges this ref into its own and drops the
  // cleanup a ref callback returns.
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      observerRef.current?.disconnect()
      observerRef.current = null
      groupRef.current = el
      if (!el) return
      const observer = new ResizeObserver(() => {
        const next = el.getBoundingClientRect().width < OVERLAY_BELOW
        flushSync(() => setOverlay(next))
      })
      observer.observe(el)
      observerRef.current = observer
    },
    [groupRef]
  )
  return [overlay, ref]
}
