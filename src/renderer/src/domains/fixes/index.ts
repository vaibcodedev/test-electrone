import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'fixes',
  routes: [
    {
      path: 'fixes',
      page: () => import('./views').then((m) => m.FixesPage),
      handle: { skeleton: 'list', filters: { chips: 3, tags: true } }
    }
  ]
})
