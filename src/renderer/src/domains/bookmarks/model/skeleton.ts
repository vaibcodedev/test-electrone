import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'
import { VIEW_KEY } from './view'

/** Tiles (a screenshot over the title) and list rows of the page. */
export const TILES = { minColumnWidth: 256, rowHeight: 268 } as const
export const ROW_HEIGHT = 84

/** The page's shape for its skeletons (route handle): header, filter row, «Нове посилання…» (`h-11`), the list. */
export const SKELETON: SkeletonShape = {
  base: 'bookmark',
  header: { actions: 3 },
  filters: { chips: 4, tags: true },
  list: { tiles: TILES, rows: { height: ROW_HEIGHT }, viewKey: VIEW_KEY, lead: 44 }
}
