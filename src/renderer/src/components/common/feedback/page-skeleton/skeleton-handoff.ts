import { useEffect, useState } from 'react'

/** Skeletons on screen now, and when the last one left it. */
let shown = 0
let leftAt = Number.NEGATIVE_INFINITY

/** A skeleton taking over from one that is on screen (or was a moment ago) waits no delay. */
const HANDOFF_MS = 100

/**
 * The delay of a skeleton that may take over from another one: the route skeleton gives way to the page's own while
 * its data loads, and waiting the usual delay again flashed an empty page between the two. Read once, at mount.
 */
export function useHandoffDelay(delay: number): number {
  const [d] = useState(() => (shown > 0 || performance.now() - leftAt < HANDOFF_MS ? 0 : delay))
  return d
}

/** Marks a skeleton as on screen while it is mounted (put it inside Delayed: mounted once really shown). */
export function useShownSkeleton(): void {
  useEffect(() => {
    shown++
    return () => {
      shown--
      if (!shown) leftAt = performance.now()
    }
  }, [])
}
