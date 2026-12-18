import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a word card. */
export const TILES = { minColumnWidth: 260, rowHeight: 126, gap: 6 } as const

/** The day's panel (TodayPanel, its skeleton too). */
export const TODAY_PANEL = 62

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  // An empty dictionary: no day's panel, the add-word field alone in the toolbar over «Словник порожній».
  base: 'word',
  empty: { header: { subtitle: false, actions: 3 } },
  // The day's panel (TodayPanel) over the toolbar: the add-word field, stage, kind, tag and search.
  header: { subtitle: false, actions: 3, bands: [TODAY_PANEL] },
  filters: { add: true, chips: 2, tags: true },
  list: { tiles: TILES }
}
