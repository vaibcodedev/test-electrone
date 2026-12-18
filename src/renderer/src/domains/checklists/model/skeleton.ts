import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a run card (the tab the page opens on). */
export const TILES = { minColumnWidth: 260, rowHeight: 190, gap: 12 } as const

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  header: { actions: 2 },
  filters: { add: true, chips: 2, tags: true },
  list: { tiles: TILES }
}
