import type { SkeletonShape } from '@/components/common/feedback/page-skeleton/page-skeleton-model'

/** «Підсумки тижня» for its skeletons (route handle). */
export const SKELETON: SkeletonShape = {
  header: { actions: 2 },
  // Nothing the week is made of (closed cards, proposals, vacancies, notes, words, code, events, money): a quiet
  // week — its line with the moon, the time card, three short cards, the two notes.
  base: [
    'card',
    'proposal',
    'application',
    'project',
    'note',
    'word',
    'snippet',
    'problem',
    'event',
    'stage',
    'money'
  ],
  empty: {
    blocks: [
      [{ span: 1, height: 120 }],
      [{ span: 1, height: 102 }],
      [5, 3, 4].map((span) => ({ span, height: 125 })),
      [
        { span: 1, height: 226 },
        { span: 1, height: 226 }
      ]
    ]
  },
  // The week line, the summary, two halves, the activity heading and card, three tiles.
  blocks: [
    [{ span: 1, height: 86 }],
    [{ span: 1, height: 235 }],
    [
      { span: 1, height: 205 },
      { span: 1, height: 205 }
    ],
    [{ span: 1, height: 21 }],
    [{ span: 1, height: 104 }],
    [1, 1, 1].map(() => ({ span: 1, height: 123 }))
  ]
}
