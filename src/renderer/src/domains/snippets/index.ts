import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'snippets',
  routes: [
    {
      path: 'snippets',
      page: () => import('./views').then((m) => m.SnippetsPage),
      handle: { skeleton: 'grid', filters: { chips: 4, tags: true } }
    }
  ]
})
