import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'components',
  routes: [
    {
      path: 'components',
      page: () => import('./views').then((m) => m.ComponentsPage),
      handle: { skeleton: 'grid', filters: { chips: 0, tags: true } }
    },
    {
      path: 'components/:id',
      page: () => import('./views').then((m) => m.ComponentPage),
      handle: { skeleton: 'detail' }
    }
  ]
})
