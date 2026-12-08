import type { ElectronApplication, Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * A short window (960×640): a page whose header (tiles, filters, the add form) leaves the list too little height
 * scrolls as one area — the list is reachable, there is no second scroll inside it, and an opened record covers what
 * is on screen. The window is put back to 1440×900 after each test (one window for the run).
 */

const resize = (app: ElectronApplication, width: number, height: number): Promise<void> =>
  app.evaluate(
    ({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h),
    [width, height] as const
  )

/** Scroll areas inside the page that really scroll, and how many sit inside another one. */
const scrollAreas = (win: Page): Promise<{ count: number; nested: number }> =>
  win.evaluate(() => {
    const all = [...document.querySelectorAll('[data-slot=page] *')].filter(
      (el) =>
        /(auto|scroll)/.test(getComputedStyle(el).overflowY) &&
        el.scrollHeight > el.clientHeight + 2 &&
        el.clientHeight > 0
    )
    return {
      count: all.length,
      nested: all.filter((a) => all.some((b) => b !== a && b.contains(a))).length
    }
  })

test.describe('коротке вікно: сторінка прокручується цілком', () => {
  test.afterEach(async ({ vault }) => resize(vault.app, 1440, 900))

  for (const [route, name] of [
    ['/clients', 'клієнти'],
    ['/english', 'слова']
  ] as const)
    test(`960×640: ${name} досяжні, без вкладеного скролу`, async ({ vault }) => {
      const { app, win, go } = vault
      await resize(app, 960, 640)
      await go(route)
      const scroller = win.locator('[data-page-scroller]')
      const row = win.locator('[data-slot=page] [data-row-key]').first()
      await expect(row).toBeAttached()
      // Either the list has a real height under the header, or the page scrolls as one and brings it into view.
      const listShown = async (): Promise<boolean> => {
        const box = await row.boundingBox()
        const page = await scroller.boundingBox()
        return !!box && !!page && box.y + 40 < page.y + page.height && box.height > 40
      }
      if (!(await listShown())) {
        await expect(scroller).toHaveAttribute('data-page-whole', 'true')
        // To the row itself, not to the end: with many records the first row leaves the virtual list there.
        await row.evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await expect.poll(listShown).toBe(true)
      }
      // The page picks its mode after measuring (ResizeObserver): wait for it to settle.
      await expect.poll(async () => (await scrollAreas(win)).nested).toBe(0)
    })

  test('960×640: відкрите слово закриває видиму частину сторінки', async ({ vault }) => {
    const { app, win, go } = vault
    await resize(app, 960, 640)
    await go('/english')
    const scroller = win.locator('[data-page-scroller]')
    const rows = win.locator('[data-slot=page] [data-row-key]')
    // Only with the words loaded is there something to scroll; the page may still switch modes after that.
    await expect(rows.first()).toBeAttached()
    await expect
      .poll(() =>
        scroller.evaluate((el) => {
          el.scrollTo({ top: el.scrollHeight })
          return el.scrollHeight - el.clientHeight - el.scrollTop
        })
      )
      .toBeLessThan(2)
    // The title, not the row's centre: on a card that has them, the centre can be a tag or a button of its own.
    await rows.last().locator('[data-card-link]').click()
    const pane = win.locator('[data-detail-overlay="open"]')
    await expect(pane).toBeVisible()
    const box = await pane.boundingBox()
    const page = await win.locator('[data-slot=page]').boundingBox()
    expect(box && page && Math.abs(box.y - page.y)).toBeLessThan(2)
    await win.keyboard.press('Escape')
    await expect(pane).toHaveCount(0)
  })
})
