import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a word card. */
export const TILES = { minColumnWidth: 260, rowHeight: 126, gap: 6 } as const

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  base: 'word',
  header: { subtitle: false, actions: 3 },
  filters: { chips: 5, tags: true },
  list: { tiles: TILES }
}
