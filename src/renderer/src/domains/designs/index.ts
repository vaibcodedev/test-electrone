import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'designs',
  routes: [
    {
      path: 'designs',
      page: () => import('./views').then((m) => m.DesignsPage),
      handle: { skeleton: 'grid', filters: { chips: 5, tags: true } }
    },
    {
      path: 'designs/boards/:id',
      page: () => import('./views').then((m) => m.MoodboardPage),
      handle: { skeleton: 'grid' }
    }
  ]
})
