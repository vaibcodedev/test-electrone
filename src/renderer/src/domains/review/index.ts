import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'review',
  routes: [
    {
      path: 'review',
      page: () => import('./views').then((m) => m.ReviewPage),
      handle: { skeleton: 'overview' }
    }
  ]
})
