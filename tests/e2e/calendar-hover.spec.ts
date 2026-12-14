import { expect, test } from './fixtures'

/**
 * The chosen day of a date picker keeps its colours under the pointer: hover must not turn the lime day white on white
 * (computed colours, before and after).
 */

test.describe('календар: вибрана дата', () => {
  test('при наведенні колір тексту й фону вибраного дня не міняється', async ({ vault }) => {
    const { win, go } = vault
    await go('/finance/income')
    await expect(
      win.locator('[data-slot="page-header"]').getByRole('button', { name: 'Додати дохід' })
    ).toBeVisible()
    await win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await win.keyboard.press('n')
    const first = win.getByRole('dialog', { name: 'Новий дохід' })
    await expect(first).toBeVisible()
    await first.getByRole('radio', { name: 'Щомісяця' }).click()
    const dialog = win.getByRole('dialog', { name: 'Новий регулярний дохід' })
    await expect(dialog).toBeVisible()

    const trigger = dialog.getByLabel('Починаючи з')
    await trigger.click()
    const calendar = win.locator('[data-slot="calendar"]')
    await expect(calendar).toBeVisible()
    // The 15th is in every month and never an outside day.
    await calendar.locator('button[data-day]:not([data-outside="true"])').nth(14).click()
    await trigger.click()

    const chosen = calendar.locator('button[data-selected-single="true"]')
    await expect(chosen).toHaveCount(1)
    const colours = (): Promise<[string, string]> =>
      chosen.evaluate((el) => {
        const s = getComputedStyle(el)
        return [s.color, s.backgroundColor] as [string, string]
      })
    // Another day first, so the pointer is not already on the chosen one.
    await calendar.locator('button[data-day]:not([data-selected-single="true"])').first().hover()
    const before = await colours()
    await chosen.hover()
    // Colours transition: wait until they stop changing.
    await win.waitForTimeout(400)
    const after = await colours()
    expect(after).toEqual(before)
    expect(before[0]).not.toBe(before[1])
  })
})
