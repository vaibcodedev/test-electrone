import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** A template row: title, purpose badges and two lines of the text (VirtualList `estimateSize`, `gap`). */
export const TEMPLATE_ROWS = { height: 118, gap: 8 } as const
/** A red-flag row (the list's own gap). */
export const FLAG_ROWS = { height: 70 } as const

/** A case tile and a case row of the portfolio (VirtualCollection). */
export const CASE_TILES = { minColumnWidth: 220, rowHeight: 230 } as const
export const CASE_ROWS = { height: 96, gap: 8 } as const

/** Shapes of the freelance pages for their skeletons (route handles). */
export const OVERVIEW_SKELETON: SkeletonShape = {
  // No proposals and no goals: the cards say so in a line each (the credits card keeps its platforms).
  base: ['proposal', 'goal'],
  empty: {
    blocks: [
      [
        { span: 1, height: 118 },
        { span: 2, height: 118 }
      ],
      [
        { span: 1, height: 167 },
        { span: 1, height: 167 }
      ],
      [{ span: 1, height: 26 }],
      [{ span: 1, height: 72 }]
    ]
  },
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
  // No proposals anywhere: the header, the tab row and the filter row's place over «Відгуків поки немає».
  base: 'proposal',
  // The tab row (TabsList, `h-9`) is the band over the filter row.
  header: { actions: 1, bands: [36] },
  filters: { chips: 0 },
  blocks: [[{ span: 1, height: 134 }]],
  columns: { width: 260, fill: true }
}
export const TEMPLATES_SKELETON: SkeletonShape = {
  header: { actions: 2 },
  filters: { add: true, chips: 5 },
  list: { rows: TEMPLATE_ROWS }
}
export const FLAGS_SKELETON: SkeletonShape = {
  header: { actions: 2 },
  filters: { add: true, chips: 0 },
  list: { rows: FLAG_ROWS }
}
/** «Калькулятор ставки»: inputs over the fixed-price card, the rate over its breakdown. */
export const CALCULATOR_SKELETON: SkeletonShape = {
  header: { actions: 0 },
  gap: 16,
  // No money recorded: the expenses field has no regular payments to sum up, so no hint under it.
  base: 'money',
  empty: {
    blocks: [
      [
        { span: 1, height: 478, then: [174] },
        { span: 1, height: 164, then: [344] }
      ]
    ]
  },
  blocks: [
    [
      { span: 1, height: 525, then: [174] },
      { span: 1, height: 164, then: [344] }
    ]
  ]
}
export const PORTFOLIO_SKELETON: SkeletonShape = {
  base: 'case',
  header: { actions: 1 },
  filters: { add: true, chips: 1 },
  list: { tiles: CASE_TILES }
}
export const GOALS_SKELETON: SkeletonShape = { base: 'goal', header: { actions: 1 } }
