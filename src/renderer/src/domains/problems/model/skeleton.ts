import { TEXT_TILE } from '@/lib/ui/collection-view'
import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** «Плитки / Список» of the page in the UI store. */
export const VIEW_KEY = 'problems'

/** A row of the list view (VirtualList `estimateSize`). */
export const ROW_HEIGHT = 76

/** The page's shape for its skeletons (route handle): header, filter row and the list region. */
export const SKELETON: SkeletonShape = {
  base: 'problem',
  header: { actions: 2 },
  filters: { add: true, chips: 3, tags: true },
  list: { tiles: TEXT_TILE, rows: { height: ROW_HEIGHT }, viewKey: VIEW_KEY }
}
