import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'trash',
  routes: [
    {
      path: 'trash',
      page: () => import('./views/trash-page').then((m) => m.TrashPage),
      handle: { skeleton: 'list', ...SKELETON }
    }
  ]
})
