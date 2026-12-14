import { useState, type ComponentType, type ReactElement } from 'react'
import type { DomainRoute } from '@/registry/types'
import { loadedPage } from '@/registry/preload'

/**
 * Renders the page itself when its chunk is here (preloaded on hover, in idle time, or visited before): React.lazy
 * suspends on its first render even then, and React holds a boundary's content 300 ms after its fallback — every
 * first visit waited that long. Picked once per mount: switching between the two would remount the page.
 */
export function RoutePage({
  route,
  Lazy
}: {
  route: DomainRoute
  /** The route's lazy page (lazyPage), for a chunk not loaded yet. */
  Lazy: ComponentType
}): ReactElement {
  const [Page] = useState(() => loadedPage(route) ?? Lazy)
  return <Page />
}
