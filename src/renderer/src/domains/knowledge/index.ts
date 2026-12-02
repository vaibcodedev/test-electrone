import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'knowledge',
  routes: [
    {
      path: 'knowledge',
      page: () => import('./views').then((m) => m.KnowledgeOverviewPage),
      handle: { skeleton: 'overview' }
    }
  ]
})
