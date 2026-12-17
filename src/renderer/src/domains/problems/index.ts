import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'problems',
  routes: [
    {
      path: 'problems',
      page: () => import('./views').then((m) => m.ProblemsPage),
      handle: { skeleton: 'list', ...SKELETON }
    }
  ]
})
