import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'review',
  routes: [
    {
      path: 'review',
      page: () => import('./views').then((m) => m.ReviewPage),
      handle: {
        skeleton: 'overview',
        header: { actions: 2 },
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
    }
  ]
})
