import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'claude',
  routes: [
    {
      path: 'claude',
      page: () => import('./views').then((m) => m.ClaudePage),
      handle: { skeleton: 'list', ...SKELETON }
    }
  ]
})
