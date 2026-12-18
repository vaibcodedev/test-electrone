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
        // «Нова мітка» in the toolbar under the title (no tags: it alone, over «Міток ще немає»).
        filters: { add: true, search: false },
        // The list of tags beside the picked one.
        blocks: [
          [
            { span: 360, height: 159 },
            { span: 753, height: 705 }
          ]
        ]
      }
    }
  ]
})
