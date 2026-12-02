import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'crm',
  routes: [
    {
      path: 'clients',
      page: () => import('./views').then((m) => m.ClientsPage),
      handle: { skeleton: 'list', filters: { chips: 4 } }
    },
    {
      path: 'clients/:id',
      page: () => import('./views').then((m) => m.ClientPage),
      handle: { skeleton: 'detail' },
      keyedById: true
    },
    {
      path: 'projects/:id',
      page: () => import('./views').then((m) => m.ProjectPage),
      handle: { skeleton: 'detail' },
      keyedById: true
    }
  ]
})
