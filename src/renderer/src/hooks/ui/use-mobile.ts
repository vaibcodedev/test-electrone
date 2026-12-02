import * as React from 'react'

const MOBILE_BREAKPOINT = 768
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(MOBILE_QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

const isNarrow = (): boolean => window.innerWidth < MOBILE_BREAKPOINT

/**
 * The window is narrower than the mobile breakpoint. Read from the window on the first render already (an external
 * store), not after mount: a narrow window no longer renders one frame of the desktop layout first.
 */
export function useIsMobile(): boolean {
  return React.useSyncExternalStore(subscribe, isNarrow)
}
