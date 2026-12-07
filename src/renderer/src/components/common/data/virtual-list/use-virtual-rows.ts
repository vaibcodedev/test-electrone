import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useUi } from '@/stores/ui-store'
import { ENTER_WINDOW_MS, NONE_FRESH, freshKeys } from './virtual-list-model'

/** Entrance (and trash-leave) motion of the rows of a virtual list: class and delay per row. */
export function useEntering(
  keys: string[]
): (index: number, key: string) => { className?: string; style?: CSSProperties } {
  const signature = keys.join('|')
  const [state, setState] = useState(() => ({ signature, keys, fresh: freshKeys(keys, []) }))
  if (state.signature !== signature)
    setState({ signature, keys, fresh: freshKeys(keys, state.keys) })
  // The window closes on a timer, not by reading the clock in render: rows remounted later by scrolling stay still.
  useEffect(() => {
    const t = setTimeout(
      () => setState((s) => (s.signature === signature ? { ...s, fresh: NONE_FRESH } : s)),
      ENTER_WINDOW_MS
    )
    return () => clearTimeout(t)
  }, [signature])
  // Rows being sent to the trash (see DetailPane) play the leave animation.
  const leaving = useUi((s) => s.leaving)
  return (index, key) => {
    if (leaving[key]) return { className: 'pointer-events-none animate-leave' }
    const order = state.fresh.get(key)
    return order !== undefined && index < 10
      ? { className: 'animate-enter', style: { animationDelay: `${Math.min(order, 8) * 18}ms` } }
      : {}
  }
}

/** Brings the open record into view once per key: one just created, or opened from search or a link. */
export function useScrollToActive(
  activeKey: string | null | undefined,
  index: number,
  scrollTo: (index: number) => void
): void {
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!activeKey) {
      done.current = null
      return
    }
    if (activeKey === done.current || index < 0) return
    done.current = activeKey
    scrollTo(index)
  }, [activeKey, index, scrollTo])
}

/**
 * Keeps the reading place when a list switches between its own scroll and the page's (the window or the AI chat
 * changed the page's height): the row that was first on screen is first again, not the top of the list.
 * `first` — the first rendered row now; `scrollToRow` scrolls a row to the top.
 */
export function useKeepPlace(
  followsPage: boolean,
  first: number,
  scrollToRow: (row: number) => void
): void {
  const anchor = useRef(0)
  const was = useRef(followsPage)
  useLayoutEffect(() => {
    if (was.current !== followsPage) {
      was.current = followsPage
      if (anchor.current > 0) scrollToRow(anchor.current)
    }
    anchor.current = first
  })
}
