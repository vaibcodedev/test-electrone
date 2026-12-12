import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'
import { bookmarkMenu } from './model/menu'

export const manifest = defineDomain({
  id: 'bookmarks',
  routes: [
    {
      path: 'bookmarks',
      page: () => import('./views').then((m) => m.BookmarksPage),
      handle: { skeleton: 'grid', ...SKELETON }
    }
  ],
  provides: { 'bookmarks.menu': bookmarkMenu },
  settingsCards: [
    {
      // «Підтягувати дані сайтів»: the bookmarks' one setting, next to the extension that saves them.
      id: 'bookmarks',
      order: 25,
      load: () =>
        import('./components/settings/link-meta-settings-card').then((m) => ({
          default: m.LinkMetaSettingsCard
        }))
    }
  ]
})
