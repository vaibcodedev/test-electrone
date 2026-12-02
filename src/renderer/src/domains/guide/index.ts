import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'guide',
  routes: [
    {
      path: 'guide',
      page: () => import('./views').then((m) => m.GuidePage),
      handle: { skeleton: 'form' }
    }
  ]
})
