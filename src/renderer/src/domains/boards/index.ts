import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'boards',
  routes: [
    {
      path: 'boards',
      page: () => import('./views').then((m) => m.BoardsPage),
      handle: { skeleton: 'grid' }
    },
    {
      path: 'boards/:id',
      page: () => import('./views').then((m) => m.BoardPage),
      handle: { skeleton: 'board' }
    },
    {
      path: 'cards/:id',
      page: () => import('./views').then((m) => m.CardRedirect),
      handle: { skeleton: 'board' }
    }
  ],
  provides: {
    'boards.cardSheet': () =>
      import('./components/card-sheet/card-sheet').then((m) => ({ default: m.CardSheet }))
  }
})
