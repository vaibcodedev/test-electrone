import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'notes',
  routes: [
    {
      path: 'notes',
      page: () => import('./views').then((m) => m.NotesPage),
      handle: { skeleton: 'list', filters: { chips: 1, tags: true } }
    }
  ]
})
