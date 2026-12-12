import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'review',
  routes: [
    {
      path: 'review',
      page: () => import('./views').then((m) => m.ReviewPage),
      handle: { skeleton: 'overview', ...SKELETON }
    }
  ]
})
