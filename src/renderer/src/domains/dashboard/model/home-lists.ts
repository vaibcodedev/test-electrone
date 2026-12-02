import type { DashboardData } from '@shared/domain/system'
import { provided } from '@/registry'
import type { Provides } from '@/registry/types'

/** Rows a home list shows before «Ще N». */
export const LIST_LIMIT = 7

export const pinKey = (p: DashboardData['pinned'][number]): string => `${p.kind}:${p.type}:${p.id}`

export interface HomeMenus {
  idea: Provides['ideas.menu']
  bookmark: Provides['bookmarks.menu']
}

/**
 * Record menus of the home lists (inbox ideas, bookmarks being read), provided by those domains' manifests. Read
 * on use, not at import: this file is reachable from the entry, and the registry must not be read at module scope.
 */
export const homeMenus = (): HomeMenus => ({
  idea: provided('ideas.menu'),
  bookmark: provided('bookmarks.menu')
})
