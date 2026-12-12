import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'tags',
  routes: [
    {
      path: 'tags',
      page: () => import('./views/tags-page').then((m) => m.TagsPage),
      handle: {
        skeleton: 'overview',
        header: { actions: 0 },
        // The «Нова мітка» card beside the list of tags.
        blocks: [
          [
            { span: 360, height: 215 },
            { span: 753, height: 705 }
          ]
        ]
      }
    }
  ]
})
