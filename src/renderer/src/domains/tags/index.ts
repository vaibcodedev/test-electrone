import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'tags',
  routes: [
    {
      path: 'tags',
      page: () => import('./views/tags-page').then((m) => m.TagsPage),
      handle: { skeleton: 'list' }
    }
  ]
})
