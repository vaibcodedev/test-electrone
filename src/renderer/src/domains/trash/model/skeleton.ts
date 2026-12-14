import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** A row of the list (VirtualList `estimateSize`, `gap`). */
export const ROWS = { height: 60, gap: 8 } as const

/** The page's shape for its skeletons (route handle). */
export const SKELETON: SkeletonShape = {
  base: 'trash',
  header: { subtitle: false, actions: 0 },
  list: { rows: ROWS }
}
