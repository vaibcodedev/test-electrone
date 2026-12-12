import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'english',
  routes: [
    {
      path: 'english',
      page: () => import('./views').then((m) => m.EnglishPage),
      handle: { skeleton: 'grid', ...SKELETON }
    },
    {
      path: 'english/review',
      page: () => import('./views').then((m) => m.ReviewPage),
      handle: { skeleton: 'focus' }
    }
  ]
})
