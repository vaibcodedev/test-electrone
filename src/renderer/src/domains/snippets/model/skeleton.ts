import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a snippet card with its code preview. */
export const TILES = { minColumnWidth: 380, rowHeight: 270, gap: 8 } as const

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  base: 'snippet',
  header: { actions: 3 },
  filters: { add: true, chips: 4, tags: true },
  list: { tiles: TILES }
}
