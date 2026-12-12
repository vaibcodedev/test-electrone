import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'notes',
  routes: [
    {
      path: 'notes',
      page: () => import('./views').then((m) => m.NotesPage),
      handle: { skeleton: 'list', ...SKELETON }
    }
  ]
})
