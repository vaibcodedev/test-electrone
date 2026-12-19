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

/**
 * An open moodboard (a record page): the actions row, the name, then design tiles three to a row beside the links
 * column; a board with fewer designs leaves the rest of the stubs unmatched, not moved.
 */
export const MOODBOARD_SKELETON: SkeletonShape = {
  blocks: [
    // The board's header (BoardHeader) starts 8px under the actions row (the board grid's `pt-2`): the name, «+ Опис»
    // and the tags with its bottom padding — 148 with an empty description (a written one makes it taller).
    [{ span: 1, height: 0 }],
    [{ span: 1, height: 148, space: 8 }],
    [1, 1, 1].map(() => ({ span: 1, height: 197, space: 12 }))
  ]
}
