import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'fixes',
  routes: [
    {
      path: 'fixes',
      page: () => import('./views').then((m) => m.FixesPage),
      handle: { skeleton: 'list', ...SKELETON }
    }
  ]
})
