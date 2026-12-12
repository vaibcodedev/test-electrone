import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'components',
  routes: [
    {
      path: 'components',
      page: () => import('./views').then((m) => m.ComponentsPage),
      handle: { skeleton: 'grid', ...SKELETON }
    },
    {
      path: 'components/:id',
      page: () => import('./views').then((m) => m.ComponentPage),
      handle: {
        skeleton: 'detail',
        // The code and the live preview side by side; the tags and links are a card of the page, not the aside.
        aside: false,
        blocks: [
          [
            { span: 1, height: 760 },
            { span: 1, height: 760 }
          ]
        ]
      }
    }
  ]
})
