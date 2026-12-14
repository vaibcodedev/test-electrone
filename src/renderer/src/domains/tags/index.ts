import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'tags',
  routes: [
    {
      path: 'tags',
      page: () => import('./views/tags-page').then((m) => m.TagsPage),
      handle: {
        skeleton: 'overview',
        base: 'tag',
        header: { actions: 0 },
        // The «Нова мітка» card beside the list of tags.
        blocks: [
          [
            { span: 360, height: 215 },
            { span: 753, height: 705 }
          ]
        ],
        // No tags: the form alone in its card, «Міток ще немає» in the other.
        empty: {
          blocks: [
            [
              { span: 360, height: 92 },
              { span: 753, height: 705 }
            ]
          ]
        }
      }
    }
  ]
})
