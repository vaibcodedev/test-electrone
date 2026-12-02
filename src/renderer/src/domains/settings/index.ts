import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'settings',
  routes: [
    {
      path: 'settings',
      page: () => import('./views/settings-page').then((m) => m.SettingsPage),
      handle: { skeleton: 'form' }
    }
  ]
})
