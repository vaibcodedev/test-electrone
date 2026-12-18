import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a library card. */
export const TILES = { minColumnWidth: 300, rowHeight: 184, gap: 8 } as const

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  base: 'library',
  header: { actions: 2 },
  filters: { add: true, chips: 4, tags: true },
  list: { tiles: TILES }
}
