import type { Locator } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * A debt row measures this month's payment: a debt with a monthly payment shows the bar, a debt without a schedule
 * shows no bar at all (an empty track read as a broken one) and says so in words.
 */

test.describe('борги: смужка платежу в рядку', () => {
  test('без графіка платежів — без смужки, з платежем — зі смужкою', async ({ vault }) => {
    const { win, rpc, go } = vault
    const plain = `Друг ${uid()}`
    const loan = `Розстрочка ${uid()}`
    await rpc('debts.create', {
      title: plain,
      kind: 'plain',
      currency: 'UAH',
      startBalance: 1000,
      startAt: Date.now() - 86_400_000
    })
    await rpc('debts.create', {
      title: loan,
      kind: 'card',
      currency: 'UAH',
      startBalance: 9000,
      startAt: Date.now() - 86_400_000,
      minPayment: 900,
      payDay: 28
    })

    await go('/finance/debts')
    const row = (title: string): Locator =>
      win.locator('[data-debt-row]').filter({ hasText: title })
    await expect(row(plain)).toBeVisible()
    await expect(row(plain).getByText('без графіка платежів')).toBeVisible()
    await expect(row(plain).getByRole('progressbar')).toHaveCount(0)

    await expect(row(loan)).toBeVisible()
    await expect(row(loan).getByRole('progressbar')).toHaveCount(1)
  })
})
