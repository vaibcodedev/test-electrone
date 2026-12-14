import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The clients tab (the one the page opens on): client cards in a grid. */
export const TILES = { minColumnWidth: 300, rowHeight: 173, gap: 12 } as const

/** The page's shape for its skeletons (route handle). */
export const SKELETON: SkeletonShape = {
  // A new base: the purpose under the title, no summary tiles, the tab switch alone in the filter row.
  base: ['client', 'project'],
  empty: { header: { actions: 2 }, filters: { chips: 1 } },
  header: { subtitle: false, actions: 2, stats: 4 },
  filters: { chips: 2 },
  list: { tiles: TILES }
}
