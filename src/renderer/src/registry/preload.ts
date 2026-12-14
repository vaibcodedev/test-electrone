import type { ComponentType } from 'react'
import { matchRoutes, type RouteObject } from 'react-router'
import type { DomainRoute } from './types'
import { allRoutes } from './index'

type PreloadRoute = RouteObject & { route: DomainRoute }

let table: PreloadRoute[] | undefined
/** Chunks asked for already: a section is fetched once, however often its links are hovered. */
const started = new Set<DomainRoute>()
/** Pages whose chunk is here: the route renders them in the same pass, without suspending (RoutePage). */
const loaded = new Map<DomainRoute, ComponentType>()

/** The page of a route if its chunk is loaded already. */
export const loadedPage = (route: DomainRoute): ComponentType | undefined => loaded.get(route)

/** Remembers a loaded page (preloaded, or loaded by its first visit). */
export function rememberPage(route: DomainRoute, page: ComponentType): void {
  loaded.set(route, page)
}

/** `#/boards/1?open=2` or `/boards/1` → `/boards/1`; anything else (a mail link, `#anchor`) → null. */
function pathOf(to: string): string | null {
  const path = (to.startsWith('#') ? to.slice(1) : to).split(/[?#]/)[0]
  return path.startsWith('/') ? path : null
}

/**
 * Starts loading the page chunk of a route before the click (a hovered or focused menu item, the highlighted section
 * of Ctrl+K, idle time after the start): the first visit then shows the page, not its route skeleton. Matched like
 * the router does (`matchRoutes` ranks `boards/:id` against `boards`); a route without a lazy page — home, the
 * quick-add window, an unknown path — is skipped. Chunks are local files: no network, one `import()` per route.
 */
export function preloadRoute(to: string): void {
  const path = pathOf(to)
  if (!path || path === '/') return
  table ??= allRoutes().map((route) => ({ path: `/${route.path}`, route }))
  const route = matchRoutes(table, path)?.at(-1)?.route.route
  if (!route || started.has(route)) return
  started.add(route)
  // A failed load (an old chunk after an update) is tried again by the router on the real visit.
  void route.page().then(
    (page) => rememberPage(route, page),
    () => started.delete(route)
  )
}
