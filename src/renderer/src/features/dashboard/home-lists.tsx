import type { DashboardData } from '@shared/domain/system'
import { ideaMenu } from '@/modules/ideas/menu'
import { bookmarkMenu } from '@/modules/bookmarks/menu'

/** Rows a home list shows before «Ще N». */
export const LIST_LIMIT = 7

export const pinKey = (p: DashboardData['pinned'][number]): string => `${p.kind}:${p.type}:${p.id}`

/**
 * Record menus of the home lists (inbox ideas, bookmarks being read). The one place these lists reach into other
 * sections; it goes to the registry when the dashboard becomes a domain (план.md §24, stage 4).
 */
export const HOME_MENUS = { idea: ideaMenu, bookmark: bookmarkMenu } as const
