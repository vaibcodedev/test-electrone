import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a design tile (the picture and its caption); the collections strip is the band over the filters. */
export const TILES = { minColumnWidth: 220, rowHeight: 287, gap: 12 } as const

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  // An empty gallery: the hint under the title, no collections strip and no filter row over «Галерея порожня».
  base: ['design', 'moodboard'],
  empty: { header: { actions: 2 }, filters: undefined },
  header: { subtitle: false, actions: 2, bands: 1 },
  filters: { chips: 5, tags: true },
  list: { tiles: TILES }
}
