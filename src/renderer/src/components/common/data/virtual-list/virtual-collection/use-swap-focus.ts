import { useEffect, useLayoutEffect, useRef } from 'react'
import { activatedByKey, rescueFocus, rowControl, rowOf } from '@/lib/ui/focus'

/**
 * Tiles and rows are two lists: swapping them (a record opened beside the list, then closed) removed the focused
 * tile or row, and focus fell to <body>. Once lost, it goes to the open record's row — or, after closing, to the
 * tile of the record open last — as soon as the new list has drawn it. A record opened from the keyboard takes focus
 * into its pane instead (DetailPane).
 */
export function useSwapFocus(tiles: boolean, activeKey: string | null | undefined): void {
  const last = useRef(activeKey)
  const was = useRef(tiles)
  const cancel = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    if (activeKey) last.current = activeKey
    if (was.current === tiles) return
    was.current = tiles
    const key = activeKey ?? last.current
    if (!key || (activeKey && activatedByKey())) return
    cancel.current?.()
    cancel.current = rescueFocus(() => rowControl(rowOf(key)), { ms: 1000 })
  }, [tiles, activeKey])
  useEffect(() => () => cancel.current?.(), [])
}
