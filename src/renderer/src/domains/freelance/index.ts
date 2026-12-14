import { defineDomain } from '@/registry/types'
import {
  CALCULATOR_SKELETON,
  FLAGS_SKELETON,
  GOALS_SKELETON,
  OVERVIEW_SKELETON,
  PLATFORM_SKELETON,
  PORTFOLIO_SKELETON,
  TEMPLATES_SKELETON
} from './model/skeleton'

export const manifest = defineDomain({
  id: 'freelance',
  routes: [
    {
      path: 'freelance',
      page: () => import('./views').then((m) => m.FreelanceOverviewPage),
      handle: { skeleton: 'overview', ...OVERVIEW_SKELETON }
    },
    {
      path: 'freelance/p/:platformId',
      page: () => import('./views').then((m) => m.PlatformPage),
      handle: { skeleton: 'board', ...PLATFORM_SKELETON }
    },
    {
      path: 'freelance/proposal/:id',
      page: () => import('./views').then((m) => m.ProposalRedirect),
      handle: { skeleton: 'board', ...PLATFORM_SKELETON }
    },
    {
      path: 'freelance/templates',
      page: () => import('./views').then((m) => m.TemplatesPage),
      handle: { skeleton: 'list', ...TEMPLATES_SKELETON }
    },
    {
      path: 'freelance/portfolio',
      page: () => import('./views').then((m) => m.PortfolioPage),
      handle: { skeleton: 'grid', ...PORTFOLIO_SKELETON }
    },
    {
      path: 'freelance/flags',
      page: () => import('./views').then((m) => m.RedFlagsPage),
      handle: { skeleton: 'list', ...FLAGS_SKELETON }
    },
    {
      path: 'freelance/goals',
      page: () => import('./views').then((m) => m.GoalsPage),
      handle: { skeleton: 'grid', ...GOALS_SKELETON }
    },
    {
      path: 'freelance/calculator',
      page: () => import('./views').then((m) => m.CalculatorPage),
      handle: { skeleton: 'form', ...CALCULATOR_SKELETON }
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
