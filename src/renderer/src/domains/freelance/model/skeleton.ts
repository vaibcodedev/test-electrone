import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** A template row: title, purpose badges and two lines of the text (VirtualList `estimateSize`, `gap`). */
export const TEMPLATE_ROWS = { height: 118, gap: 8 } as const
/** A red-flag row (the list's own gap). */
export const FLAG_ROWS = { height: 70 } as const

/** Shapes of the freelance pages for their skeletons (route handles). */
export const OVERVIEW_SKELETON: SkeletonShape = {
  header: { actions: 1 },
  blocks: [
    [
      { span: 1, height: 176 },
      { span: 2, height: 176 }
    ],
    [
      { span: 1, height: 167 },
      { span: 1, height: 167 }
    ],
    // «Потребує уваги» heading, then its card.
    [{ span: 1, height: 26 }],
    [{ span: 1, height: 72 }]
  ]
}
/** A platform: its tab row, the summary card, the proposal columns down to the bottom. */
export const PLATFORM_SKELETON: SkeletonShape = {
  header: { actions: 1, bands: 1 },
  filters: { chips: 0 },
  blocks: [[{ span: 1, height: 134 }]],
  columns: { width: 260, fill: true }
}
export const TEMPLATES_SKELETON: SkeletonShape = {
  header: { actions: 2 },
  filters: { chips: 5 },
  list: { rows: TEMPLATE_ROWS }
}
export const FLAGS_SKELETON: SkeletonShape = {
  header: { actions: 2 },
  filters: { chips: 0 },
  list: { rows: FLAG_ROWS }
}
export const CALCULATOR_SKELETON: SkeletonShape = {
  header: { actions: 0 },
  blocks: [
    [
      { span: 1, height: 505, then: [174] },
      { span: 1, height: 164, then: [344] }
    ]
  ]
}
