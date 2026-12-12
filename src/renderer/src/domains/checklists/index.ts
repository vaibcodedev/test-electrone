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
      handle: {
        skeleton: 'detail',
        // Title, progress, notes, the first group.
        blocks: [
          [{ span: 1, height: 34 }],
          [{ span: 1, height: 74, space: 17 }],
          [{ span: 1, height: 38, space: 21 }],
          [{ span: 1, height: 24, space: 46 }]
        ]
      }
    }
  ]
})
