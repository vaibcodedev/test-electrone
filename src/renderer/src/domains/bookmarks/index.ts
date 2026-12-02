import { defineDomain } from '@/registry/types'
import { bookmarkMenu } from './model/menu'

export const manifest = defineDomain({
  id: 'bookmarks',
  routes: [
    {
      path: 'bookmarks',
      page: () => import('./views').then((m) => m.BookmarksPage),
      handle: { skeleton: 'list', filters: { chips: 4, tags: true } }
    }
  ],
  provides: { 'bookmarks.menu': bookmarkMenu }
})
