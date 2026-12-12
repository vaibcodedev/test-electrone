import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'libraries',
  routes: [
    {
      path: 'libraries',
      page: () => import('./views').then((m) => m.LibrariesPage),
      handle: { skeleton: 'grid', ...SKELETON }
    }
  ]
})
