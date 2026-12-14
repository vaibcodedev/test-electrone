import { expect, test } from './fixtures'

/** «Фінанси → Огляд»: the five stat tiles of a row are one height (a note in one tile must not stretch only it). */

test.describe('фінанси: огляд', () => {
  test('плитки-показники в одному ряду однієї висоти', async ({ vault }) => {
    const { win, go } = vault
    await go('/finance')
    const tiles = win.locator('.stagger.grid').first().locator('> *')
    await expect(tiles).toHaveCount(5)
    const boxes = await tiles.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect()
        return { top: Math.round(r.top), height: Math.round(r.height) }
      })
    )
    // Whatever the grid makes of the width (one row or 3 + 2), the tiles of a row are one height.
    const rows = new Map<number, number[]>()
    for (const b of boxes) rows.set(b.top, [...(rows.get(b.top) ?? []), b.height])
    expect(rows.size).toBeGreaterThan(0)
    for (const heights of rows.values())
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)
  })
})
