import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** How far from the bottom still counts as «at the end» (a pixel or two of rounding, a half-seen last line). */
const AT_END_SLACK = 24

export interface LogFollow {
  /** For the scroll area's `onScroll`. */
  onScroll: () => void
  /** Lines that came while the person was reading higher up. */
  unseen: number
  /** The view sticks to the newest line. */
  following: boolean
  /** Back to the newest line, and follow it again. */
  toEnd: () => void
}

/**
 * Keeps a log scrolled to its newest line, until the person scrolls up to read: then it stays where they are and
 * counts the new lines, and `toEnd` goes back. `total` counts every line ever added (it grows even when the oldest
 * are dropped), `content` is the box the lines sit in: its height changes when lines wrap or get measured.
 */
export function useLogFollow(
  scrollRef: RefObject<HTMLElement | null>,
  content: boolean,
  total: number
): LogFollow {
  const stick = useRef(true)
  const latest = useRef(total)
  // The line count at the moment the person scrolled away; null — they are at the end.
  const [detachedAt, setDetachedAt] = useState<number | null>(null)

  const scrollToEnd = useCallback((): void => {
    const el = scrollRef.current
    if (el) el.scrollTop = Math.max(el.scrollHeight - el.clientHeight, 0)
  }, [scrollRef])

  useLayoutEffect(() => {
    latest.current = total
    if (stick.current) scrollToEnd()
  }, [total, scrollToEnd])

  // Wrapping on or off, lines measured after they were skipped, the pane resized: the end stays in view.
  useEffect(() => {
    const box = scrollRef.current?.firstElementChild
    if (!content || !box) return
    const observer = new ResizeObserver(() => {
      if (stick.current) scrollToEnd()
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [content, scrollRef, scrollToEnd])

  const onScroll = useCallback((): void => {
    const el = scrollRef.current
    if (!el) return
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight <= AT_END_SLACK
    stick.current = atEnd
    setDetachedAt((prev) => (atEnd ? null : (prev ?? latest.current)))
  }, [scrollRef])

  const toEnd = useCallback((): void => {
    stick.current = true
    setDetachedAt(null)
    scrollToEnd()
  }, [scrollToEnd])

  return {
    onScroll,
    unseen: detachedAt === null ? 0 : Math.max(total - detachedAt, 0),
    following: detachedAt === null,
    toEnd
  }
}
