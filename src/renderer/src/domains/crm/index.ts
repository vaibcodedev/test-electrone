import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'crm',
  routes: [
    {
      path: 'clients',
      page: () => import('./views').then((m) => m.ClientsPage),
      handle: { skeleton: 'grid', ...SKELETON }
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
