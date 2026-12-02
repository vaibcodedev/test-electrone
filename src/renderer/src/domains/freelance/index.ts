import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'freelance',
  routes: [
    {
      path: 'freelance',
      page: () => import('./views').then((m) => m.FreelanceOverviewPage),
      handle: { skeleton: 'overview' }
    },
    {
      path: 'freelance/p/:platformId',
      page: () => import('./views').then((m) => m.PlatformPage),
      handle: { skeleton: 'board' }
    },
    {
      path: 'freelance/proposal/:id',
      page: () => import('./views').then((m) => m.ProposalRedirect),
      handle: { skeleton: 'board' }
    },
    {
      path: 'freelance/templates',
      page: () => import('./views').then((m) => m.TemplatesPage),
      handle: { skeleton: 'list', filters: { chips: 5 } }
    },
    {
      path: 'freelance/portfolio',
      page: () => import('./views').then((m) => m.PortfolioPage),
      handle: { skeleton: 'grid', filters: { chips: 3 } }
    },
    {
      path: 'freelance/flags',
      page: () => import('./views').then((m) => m.RedFlagsPage),
      handle: { skeleton: 'list', filters: { chips: 0 } }
    },
    {
      path: 'freelance/goals',
      page: () => import('./views').then((m) => m.GoalsPage),
      handle: { skeleton: 'grid' }
    },
    {
      path: 'freelance/calculator',
      page: () => import('./views').then((m) => m.CalculatorPage),
      handle: { skeleton: 'form' }
    }
  ],
  overlays: [
    {
      id: 'platform-dialog',
      load: () =>
        import('./components/platform/platform-create-dialog').then((m) => ({
          default: m.PlatformDialogHost
        })),
      // «Нова платформа» from the sidebar: loaded on the first open, then kept for the close animation.
      mountOn: (ui) => ui.platformDialogOpen
    }
  ]
})
