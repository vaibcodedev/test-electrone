import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'knowledge',
  routes: [
    {
      path: 'knowledge',
      page: () => import('./views').then((m) => m.KnowledgeOverviewPage),
      handle: { skeleton: 'overview', ...SKELETON }
    }
  ]
})
