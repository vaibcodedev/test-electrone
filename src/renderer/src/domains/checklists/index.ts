import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'checklists',
  routes: [
    {
      path: 'checklists',
      page: () => import('./views').then((m) => m.ChecklistsPage),
      handle: { skeleton: 'grid', ...SKELETON }
    },
    {
      path: 'checklists/:id',
      page: () => import('./views').then((m) => m.ChecklistPage),
      handle: { skeleton: 'detail' }
    }
  ]
})
