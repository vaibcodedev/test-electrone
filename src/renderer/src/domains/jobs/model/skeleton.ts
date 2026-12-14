import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'
import { SITE_CARD } from './constants'

/** A question row (VirtualList `estimateSize`). */
export const QUESTION_ROW = 69
/** A company row. */
export const COMPANY_ROW = 68

/** Shapes of the job-search pages for their skeletons (route handles). */
export const OVERVIEW_SKELETON: SkeletonShape = {
  header: { actions: 2 },
  blocks: [
    [
      { span: 462, height: 389 },
      { span: 651, height: 389 }
    ],
    [1, 1, 1].map(() => ({ span: 1, height: 95 })),
    [
      { span: 1, height: 128 },
      { span: 1, height: 128 }
    ]
  ]
}
export const QUESTIONS_SKELETON: SkeletonShape = {
  base: 'question',
  header: { actions: 4 },
  filters: { chips: 3, tags: true },
  list: { rows: { height: QUESTION_ROW } }
}
export const COMPANIES_SKELETON: SkeletonShape = {
  base: 'company',
  header: { actions: 1 },
  filters: { chips: 0 },
  // «Нова компанія…» over the list: InputGroup `h-11`.
  list: { rows: { height: COMPANY_ROW }, lead: 44 }
}
/** «Сайти вакансій»: site cards in a column of 896 px (max-w-4xl). */
export const BOARDS_SKELETON: SkeletonShape = {
  header: { actions: 1 },
  blocks: [
    [
      { span: 896, height: SITE_CARD, then: [SITE_CARD, SITE_CARD] },
      { span: 229, height: 0 }
    ]
  ]
}
export const STATS_SKELETON: SkeletonShape = {
  base: 'application',
  header: { actions: 1 },
  blocks: [319, 176, 176].map((height) => [
    { span: 1, height },
    { span: 1, height }
  ])
}
