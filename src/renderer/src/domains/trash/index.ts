import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'trash',
  routes: [
    {
      path: 'trash',
      page: () => import('./views/trash-page').then((m) => m.TrashPage),
      handle: { skeleton: 'list' }
    }
  ]
})
