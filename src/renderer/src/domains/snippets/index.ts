import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'snippets',
  routes: [
    {
      path: 'snippets',
      page: () => import('./views').then((m) => m.SnippetsPage),
      handle: { skeleton: 'grid', ...SKELETON }
    }
  ]
})
