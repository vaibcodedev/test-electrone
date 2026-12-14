import { useEffect } from 'react'
import { preloadRoute } from '@/registry/preload'

/** What leads to a page: an in-app link, or a control that navigates in code and says where (`data-preload-route`). */
const TARGET = 'a[href^="#/"], [data-preload-route]'

/** How long after the start the warm-up waits: the first screen and its queries go first. */
const WARM_AFTER_MS = 2000

function onIntent(e: Event): void {
  if (!(e.target instanceof Element)) return
  const el = e.target.closest(TARGET)
  const to = el?.getAttribute('data-preload-route') ?? el?.getAttribute('href')
  if (to) preloadRoute(to)
}

/**
 * The page chunk of a section starts loading when the pointer or the focus reaches a link to it (menu, flyout,
 * a record row), so the first visit opens the page instead of its route skeleton; `warm` — the most visited sections,
 * loaded one per idle moment once the start is over. One listener for the whole window; a chunk is fetched once.
 */
export function useRoutePreload(warm: readonly string[]): void {
  useEffect(() => {
    document.addEventListener('pointerover', onIntent, { passive: true })
    document.addEventListener('focusin', onIntent)
    let idle = 0
    const queue = [...warm]
    const next = (): void => {
      const to = queue.shift()
      if (!to) return
      preloadRoute(to)
      idle = requestIdleCallback(next)
    }
    const timer = window.setTimeout(() => (idle = requestIdleCallback(next)), WARM_AFTER_MS)
    return () => {
      document.removeEventListener('pointerover', onIntent)
      document.removeEventListener('focusin', onIntent)
      window.clearTimeout(timer)
      cancelIdleCallback(idle)
    }
  }, [warm])
}
