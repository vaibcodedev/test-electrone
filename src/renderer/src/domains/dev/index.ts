import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'dev',
  routes: [
    {
      path: 'dev',
      page: () => import('./views').then((m) => m.DevProjectsPage),
      handle: {
        skeleton: 'grid',
        base: 'devProject',
        header: { actions: 1 },
        filters: { chips: 3 }
      }
    },
    {
      path: 'dev/github',
      page: () => import('./views').then((m) => m.GithubPage),
      handle: { skeleton: 'list' }
    }
  ],
  settingsCards: [
    {
      id: 'github',
      order: 10,
      load: () =>
        import('./components/settings/github-settings-card').then((m) => ({
          default: m.GithubSettingsCard
        }))
    },
    {
      id: 'extension',
      order: 20,
      load: () =>
        import('./components/settings/extension-settings-card').then((m) => ({
          default: m.ExtensionSettingsCard
        }))
    }
  ]
})
