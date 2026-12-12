import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** A debt row and a plan row (VirtualList `estimateSize`, `gap`; the plans keep the list's own gap). */
export const DEBT_ROWS = { height: 90, gap: 8 } as const
export const PLAN_ROWS = { height: 71 } as const

/** Shapes of the finance tabs for their skeletons (route handles): the tab row, no subtitle. */
const HUB = { hub: 'finance' } as const
export const OVERVIEW_SKELETON: SkeletonShape = {
  ...HUB,
  header: { subtitle: false, actions: 1 },
  blocks: [
    [1, 1, 1, 1, 1].map(() => ({ span: 1, height: 195 })),
    [{ span: 1, height: 370 }],
    [305, 212, 164].map((height) => ({ span: 1, height }))
  ]
}
export const INCOME_SKELETON: SkeletonShape = {
  ...HUB,
  header: { subtitle: false, actions: 3 },
  blocks: [[{ span: 1, height: 427 }], [{ span: 1, height: 346 }]]
}
export const EXPENSES_SKELETON: SkeletonShape = {
  ...HUB,
  header: { subtitle: false, actions: 2 },
  blocks: [[{ span: 1, height: 325 }], [{ span: 1, height: 273 }], [{ span: 1, height: 308 }]]
}
export const WITHDRAWALS_SKELETON: SkeletonShape = {
  ...HUB,
  header: { subtitle: false, actions: 2 },
  blocks: [[{ span: 1, height: 256 }]]
}
export const DEBTS_SKELETON: SkeletonShape = {
  ...HUB,
  header: { subtitle: false, actions: 1, stats: 4 },
  filters: { chips: 3 },
  list: { rows: DEBT_ROWS }
}
export const PLANS_SKELETON: SkeletonShape = {
  ...HUB,
  header: { subtitle: false, actions: 2 },
  list: { rows: PLAN_ROWS }
}
