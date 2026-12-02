import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'english',
  routes: [
    {
      path: 'english',
      page: () => import('./views').then((m) => m.EnglishPage),
      handle: { skeleton: 'grid', filters: { chips: 5, tags: true } }
    },
    {
      path: 'english/review',
      page: () => import('./views').then((m) => m.ReviewPage),
      handle: { skeleton: 'focus' }
    }
  ]
})
