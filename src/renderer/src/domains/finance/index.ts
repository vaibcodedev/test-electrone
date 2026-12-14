import { defineDomain } from '@/registry/types'
import {
  DEBTS_SKELETON,
  EXPENSES_SKELETON,
  INCOME_SKELETON,
  OVERVIEW_SKELETON,
  PLANS_SKELETON,
  WITHDRAWALS_SKELETON
} from './model/skeleton'

export const manifest = defineDomain({
  id: 'finance',
  routes: [
    {
      path: 'finance',
      page: () => import('./views').then((m) => m.FinanceOverviewPage),
      handle: { skeleton: 'overview', ...OVERVIEW_SKELETON }
    },
    {
      path: 'finance/income',
      page: () => import('./views').then((m) => m.IncomePage),
      handle: { skeleton: 'overview', ...INCOME_SKELETON }
    },
    {
      path: 'finance/expenses',
      page: () => import('./views').then((m) => m.ExpensesPage),
      handle: { skeleton: 'overview', ...EXPENSES_SKELETON }
    },
    {
      path: 'finance/withdrawals',
      page: () => import('./views').then((m) => m.WithdrawalsPage),
      handle: { skeleton: 'overview', ...WITHDRAWALS_SKELETON }
    },
    {
      path: 'finance/debts',
      page: () => import('./views').then((m) => m.DebtsPage),
      handle: { skeleton: 'list', ...DEBTS_SKELETON }
    },
    {
      path: 'finance/plans',
      page: () => import('./views').then((m) => m.PlansPage),
      handle: { skeleton: 'list', ...PLANS_SKELETON }
    }
  ],
  provides: {
    'finance.subscriptionDialog': () =>
      import('./components/dialogs/subscription-dialog').then((m) => ({
        default: m.SubscriptionDialog
      }))
  },
  settingsCards: [
    {
      // «Курси валют»: the bank rates plans and withdrawals count with, after the bookmarks' card (25).
      id: 'rates',
      order: 30,
      load: () =>
        import('./components/rates-settings-card').then((m) => ({
          default: m.RatesSettingsCard
        }))
    }
  ]
})
