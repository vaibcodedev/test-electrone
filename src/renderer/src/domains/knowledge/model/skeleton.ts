import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** A row of the four section tiles (SectionCards, `h-31`). */
const TILES = [1, 1, 1, 1].map(() => ({ span: 1, height: 124 }))

/** The overview's shape for its skeletons (route handle): eight section tiles, then the cards of lists. */
export const SKELETON: SkeletonShape = {
  header: { actions: 0 },
  // Nothing in any section (KNOWLEDGE_TYPES): every list card is its one line, «Нещодавнє» with «Створити нотатку».
  base: [
    'note',
    'claude',
    'snippet',
    'component',
    'library',
    'problem',
    'design',
    'bookmark',
    'moodboard'
  ],
  empty: {
    blocks: [
      TILES,
      TILES,
      [
        { span: 1, height: 138 },
        { span: 1, height: 138 }
      ],
      [
        { span: 1, height: 109 },
        { span: 1, height: 109 }
      ]
    ]
  },
  blocks: [
    TILES,
    TILES,
    [
      { span: 1, height: 534 },
      { span: 1, height: 534 }
    ]
  ]
}
