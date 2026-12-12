import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'boards',
  routes: [
    {
      path: 'boards',
      page: () => import('./views').then((m) => m.BoardsPage),
      handle: { skeleton: 'grid', ...SKELETON }
    },
    {
      path: 'boards/:id',
      page: () => import('./views').then((m) => m.BoardPage),
      handle: { skeleton: 'board', header: { record: true } }
    },
    {
      path: 'cards/:id',
      page: () => import('./views').then((m) => m.CardRedirect),
      handle: { skeleton: 'board', header: { record: true } }
    }
  ],
  provides: {
    'boards.cardSheet': () =>
      import('./components/card-sheet/card-sheet').then((m) => ({ default: m.CardSheet }))
  }
})
