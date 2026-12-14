import { expect, test } from './fixtures'

/**
 * The day of the month as a grid (`DayOfMonthField`) in «Новий регулярний платіж»: 29–31 warn that a short month takes
 * the last day, 1–28 say nothing; picking a day closes the grid and shows it on the trigger.
 */

const HINT = 'У коротших місяцях списання припадає на останній день місяця.'

test.describe('день місяця: сітка', () => {
  test('31 → підказка про короткі місяці, 15 → без підказки', async ({ vault }) => {
    const { win, go } = vault
    await go('/finance/expenses')
    await win
      .locator('[data-slot="card"]')
      .filter({ has: win.getByText(/^Регулярні платежі на /) })
      .getByRole('button', { name: 'Додати платіж' })
      .first()
      .click()
    const dialog = win.getByRole('dialog', { name: 'Новий регулярний платіж' })
    await expect(dialog).toBeVisible()
    const trigger = dialog.getByLabel('День списання')

    await trigger.click()
    const grid = win.getByLabel('День місяця', { exact: true })
    await expect(grid.getByRole('radio')).toHaveCount(31)
    await grid.getByRole('radio', { name: '31-го числа' }).click()
    // Picking closes the grid and writes the day on the trigger.
    await expect(grid).toBeHidden()
    await expect(trigger).toHaveText(/31-го числа/)

    await trigger.click()
    await expect(win.getByText(HINT)).toBeVisible()
    await win.getByRole('radio', { name: '15-го числа' }).click()
    await expect(trigger).toHaveText(/15-го числа/)

    await trigger.click()
    await expect(win.getByLabel('День місяця', { exact: true })).toBeVisible()
    await expect(win.getByText(HINT)).toHaveCount(0)
    await win.getByRole('radio', { name: '28-го числа' }).click()
    await trigger.click()
    await expect(win.getByText(HINT)).toHaveCount(0)
    await win.getByRole('radio', { name: '29-го числа' }).click()
    await trigger.click()
    await expect(win.getByText(HINT)).toBeVisible()
  })
})
