import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'
import { DEBT_ROWS } from '../debts/model/skeleton'
import { PLAN_ROWS } from '../plans/model/skeleton'

/** Shapes of the finance tabs for their skeletons (route handles): the tab row, no subtitle. */
const HUB = { hub: 'finance' } as const
/** No money recorded at all (`money`): the cards of each tab say so in a line or two. */
const MONEY = 'money'
export const OVERVIEW_SKELETON: SkeletonShape = {
  ...HUB,
  base: MONEY,
  empty: {
    blocks: [
      [1, 1, 1, 1, 1].map(() => ({ span: 1, height: 118 })),
      [{ span: 1, height: 307 }],
      [243, 243, 243].map((height) => ({ span: 1, height }))
    ]
  },
  header: { subtitle: false, actions: 1 },
  blocks: [
    [1, 1, 1, 1, 1].map(() => ({ span: 1, height: 164 })),
    [{ span: 1, height: 351 }],
    // The three cards of a row are one height (the grid stretches them).
    [260, 260, 260].map((height) => ({ span: 1, height }))
  ]
}
export const INCOME_SKELETON: SkeletonShape = {
  ...HUB,
  base: MONEY,
  empty: { blocks: [[{ span: 1, height: 270 }], [{ span: 1, height: 207 }]] },
  header: { subtitle: false, actions: 3 },
  blocks: [[{ span: 1, height: 427 }], [{ span: 1, height: 346 }]]
}
export const EXPENSES_SKELETON: SkeletonShape = {
  ...HUB,
  base: MONEY,
  empty: {
    blocks: [[{ span: 1, height: 249 }], [{ span: 1, height: 249 }], [{ span: 1, height: 308 }]]
  },
  header: { subtitle: false, actions: 2 },
  blocks: [[{ span: 1, height: 325 }], [{ span: 1, height: 273 }], [{ span: 1, height: 308 }]]
}
export const WITHDRAWALS_SKELETON: SkeletonShape = {
  base: 'withdrawal',
  ...HUB,
  header: { subtitle: false, actions: 2 },
  blocks: [[{ span: 1, height: 256 }]]
}
export const DEBTS_SKELETON: SkeletonShape = {
  base: 'debt',
  // An empty base: the section's purpose under the title, no totals.
  empty: { header: { actions: 1 } },
  ...HUB,
  header: { subtitle: false, actions: 1, stats: 4, statsYieldOpen: true },
  filters: { chips: 3 },
  list: { rows: DEBT_ROWS }
}
export const PLANS_SKELETON: SkeletonShape = {
  base: 'finplan',
  empty: { header: { actions: 2 } },
  ...HUB,
  header: { subtitle: false, actions: 2 },
  list: { rows: PLAN_ROWS }
}
