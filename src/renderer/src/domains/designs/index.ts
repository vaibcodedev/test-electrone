import { defineDomain } from '@/registry/types'
import { MOODBOARD_SKELETON, SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'designs',
  routes: [
    {
      path: 'designs',
      page: () => import('./views').then((m) => m.DesignsPage),
      handle: { skeleton: 'grid', ...SKELETON }
    },
    {
      path: 'designs/boards/:id',
      page: () => import('./views').then((m) => m.MoodboardPage),
      handle: { skeleton: 'detail', ...MOODBOARD_SKELETON }
    }
  ]
})
