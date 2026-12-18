import { TEXT_TILE } from '@/lib/ui/collection-view'
import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** «Плитки / Список» of the page in the UI store. */
export const VIEW_KEY = 'notes'

/** A row of the list view (VirtualList `estimateSize`). */
export const ROW_HEIGHT = 84

/** The page's shape for its skeletons (route handle): header, filter row and the list region. */
export const SKELETON: SkeletonShape = {
  base: 'note',
  header: { actions: 2 },
  filters: { add: true, chips: 1, tags: true },
  list: { tiles: TEXT_TILE, rows: { height: ROW_HEIGHT }, viewKey: VIEW_KEY }
}
