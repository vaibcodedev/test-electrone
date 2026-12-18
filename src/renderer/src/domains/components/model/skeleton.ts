import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a component card with its screenshot. */
export const TILES = { minColumnWidth: 260, rowHeight: 276, gap: 12 } as const

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  base: 'component',
  header: { actions: 1 },
  filters: { add: true, chips: 0, tags: true },
  list: { tiles: TILES }
}
