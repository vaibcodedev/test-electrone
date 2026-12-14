import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** The grid's tiles (VirtualGrid): the column rule and a word card. */
export const TILES = { minColumnWidth: 260, rowHeight: 126, gap: 6 } as const

/** The day's panel (TodayPanel, its skeleton too) and the add-word field (AddWordForm, InputGroup `h-9`). */
export const TODAY_PANEL = 62
export const ADD_WORD = 36

/** The page's shape for its skeletons (route handle): header, filter row and the grid. */
export const SKELETON: SkeletonShape = {
  // An empty dictionary: the add-word field alone under the title, no filter row over «Словник порожній».
  base: 'word',
  empty: { header: { subtitle: false, actions: 3, bands: [ADD_WORD] }, filters: undefined },
  // The day's panel (TodayPanel) and the add-word field over the filter row.
  header: { subtitle: false, actions: 3, bands: [TODAY_PANEL, ADD_WORD] },
  filters: { chips: 5, tags: true },
  list: { tiles: TILES }
}
