import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'knowledge',
  routes: [
    {
      path: 'knowledge',
      page: () => import('./views').then((m) => m.KnowledgeOverviewPage),
      handle: {
        skeleton: 'overview',
        header: { actions: 0 },
        // Eight section tiles, then the two lists.
        blocks: [
          [1, 1, 1, 1].map(() => ({ span: 1, height: 124 })),
          [1, 1, 1, 1].map(() => ({ span: 1, height: 124 })),
          [
            { span: 1, height: 534 },
            { span: 1, height: 534 }
          ]
        ]
      }
    }
  ]
})
