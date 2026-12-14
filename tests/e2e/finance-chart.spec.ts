import { expect, test } from './fixtures'

/**
 * «Фінанси → Огляд», «Доходи й витрати за рік» (ChartCard, docs/design-system.md → Графіки): an image with a name and a
 * hidden table of the values, the tooltip from the keyboard, the legend toggling a series but never the last one.
 */
test.describe('фінанси: графік року', () => {
  test('клавіатура, легенда й таблиця значень', async ({ vault }) => {
    const { win, go, rpc } = vault
    const now = Date.now()
    await rpc('finance.createIncome', {
      title: 'Графік: дохід',
      amount: 8000,
      currency: 'UAH',
      at: now
    })
    await rpc('finance.createExpense', {
      title: 'Графік: кава',
      amount: 50,
      currency: 'UAH',
      category: 'other',
      at: now
    })
    await go('/finance')
    const card = win.locator('[data-chart-card]', { hasText: 'Доходи й витрати за рік' })
    const chart = card.getByRole('img', { name: /Доходи й витрати за рік/ })
    await expect(chart).toBeVisible()

    // A 50 ₴ coffee beside 8 000 ₴ still draws a bar, and no bar is wider than 24px.
    // Zero months draw nothing (height 0); a bar that is there is at least 3px tall.
    const bars = await card
      .locator('.recharts-bar-rectangle path')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0))
    expect(bars.length).toBeGreaterThanOrEqual(2)
    for (const r of bars) {
      expect(r.width).toBeLessThanOrEqual(24.5)
      expect(r.height).toBeGreaterThanOrEqual(2.5)
    }

    // The values for screen readers: a row per month with both series.
    const table = card.locator('table')
    await expect(table.locator('tbody tr')).toHaveCount(12)
    await expect(table.locator('thead th')).toHaveText(['Місяць', 'Доходи', 'Витрати'])

    // Tab onto the chart shows the tooltip of the first month; → moves it on.
    await chart.focus()
    const tip = card.locator('.recharts-tooltip-wrapper')
    await expect(tip).toContainText('Доходи')
    const first = await tip.innerText()
    await win.keyboard.press('ArrowRight')
    await expect(tip).not.toHaveText(first)

    // The legend switches a series off and on; the last one shown stays.
    const legend = card.getByRole('toolbar', { name: 'Що показати на графіку' })
    const income = legend.getByRole('button', { name: 'Доходи' })
    const expenses = legend.getByRole('button', { name: 'Витрати' })
    await expect(income).toHaveAttribute('aria-pressed', 'true')
    await income.click()
    await expect(income).toHaveAttribute('aria-pressed', 'false')
    await expenses.click()
    await expect(expenses).toHaveAttribute('aria-pressed', 'true')
    await income.click()
    await expect(income).toHaveAttribute('aria-pressed', 'true')
  })
})
