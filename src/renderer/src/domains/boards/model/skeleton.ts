import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a board card. */
export const TILES = { minColumnWidth: 260, rowHeight: 220, gap: 12 } as const

/** The page's shape for its skeletons (route handle): header and the grid. */
export const SKELETON: SkeletonShape = {
  base: 'board',
  header: { subtitle: false, actions: 1 },
  list: { tiles: TILES }
}
