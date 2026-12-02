import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'finance',
  routes: [
    {
      path: 'finance',
      page: () => import('./views').then((m) => m.FinanceOverviewPage),
      handle: { skeleton: 'overview', hub: 'finance' }
    },
    {
      path: 'finance/income',
      page: () => import('./views').then((m) => m.IncomePage),
      handle: { skeleton: 'list', filters: { chips: 4 }, hub: 'finance' }
    },
    {
      path: 'finance/expenses',
      page: () => import('./views').then((m) => m.ExpensesPage),
      handle: { skeleton: 'list', filters: { chips: 4 }, hub: 'finance' }
    },
    {
      path: 'finance/withdrawals',
      page: () => import('./views').then((m) => m.WithdrawalsPage),
      handle: { skeleton: 'list', filters: { chips: 4 }, hub: 'finance' }
    },
    {
      path: 'finance/debts',
      page: () => import('./views').then((m) => m.DebtsPage),
      handle: { skeleton: 'list', filters: { chips: 3 }, hub: 'finance' }
    },
    {
      path: 'finance/plans',
      page: () => import('./views').then((m) => m.PlansPage),
      handle: { skeleton: 'list', hub: 'finance' }
    }
  ],
  provides: {
    'finance.subscriptionDialog': () =>
      import('./components/dialogs/subscription-dialog').then((m) => ({
        default: m.SubscriptionDialog
      }))
  }
})
