import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'checklists',
  routes: [
    {
      path: 'checklists',
      page: () => import('./views').then((m) => m.ChecklistsPage),
      handle: { skeleton: 'grid', filters: { chips: 2, tags: true } }
    },
    {
      path: 'checklists/:id',
      page: () => import('./views').then((m) => m.ChecklistPage),
      handle: { skeleton: 'detail' }
    }
  ]
})
