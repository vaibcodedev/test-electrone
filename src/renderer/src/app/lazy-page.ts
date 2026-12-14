import { lazy, type ComponentType } from 'react'
import type { DomainRoute } from '@/registry/types'
import { rememberPage } from '@/registry/preload'
import { skeletonsSettled } from '@/lib/motion/skeleton-timing'

/**
 * A domain route's lazy page. The chunk comes once; a route skeleton already seen (the chunk took longer than its
 * delay) stays its minimum before the page takes it, so it doesn't blink (docs/design-system.md §11).
 */
export function lazyPage(route: DomainRoute): ComponentType {
  return lazy(async () => {
    const page = await route.page()
    rememberPage(route, page)
    await skeletonsSettled()
    return { default: page }
  })
}
