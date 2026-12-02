import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'claude',
  routes: [
    {
      path: 'claude',
      page: () => import('./views').then((m) => m.ClaudePage),
      handle: { skeleton: 'list', filters: { chips: 4, tags: true } }
    }
  ]
})
