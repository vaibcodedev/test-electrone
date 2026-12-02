import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'libraries',
  routes: [
    {
      path: 'libraries',
      page: () => import('./views').then((m) => m.LibrariesPage),
      handle: { skeleton: 'grid', filters: { chips: 4, tags: true } }
    }
  ]
})
