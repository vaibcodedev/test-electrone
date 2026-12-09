import type { Page } from '@playwright/test'
import { expect, resizeWindow, test, uid } from './fixtures'

/**
 * A short window (960×640): a page whose header (tiles, filters, the add form) leaves the list too little height
 * scrolls as one area — the list is reachable, there is no second scroll inside it, and an opened record covers what
 * is on screen.
 */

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
  for (const [route, name] of [
    ['/clients', 'клієнти'],
    ['/english', 'слова']
  ] as const)
    test(`960×640: ${name} досяжні, без вкладеного скролу`, async ({ vault }) => {
      const { app, win, go } = vault
      await resizeWindow(app, win, 960, 640)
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
    await resizeWindow(app, win, 960, 640)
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
    await rows.last().click()
    const pane = win.locator('[data-detail-overlay="open"]')
    await expect(pane).toBeVisible()
    const box = await pane.boundingBox()
    const page = await win.locator('[data-slot=page]').boundingBox()
    expect(box && page && Math.abs(box.y - page.y)).toBeLessThan(2)
    await win.keyboard.press('Escape')
    await expect(pane).toHaveCount(0)
  })
})

/** The page header's hairline: shown only while rows go under the header. */
const edgeShown = (win: Page): Promise<boolean> =>
  win.locator('[data-slot=page-header-edge]').evaluate((el) => getComputedStyle(el).opacity === '1')

/** Whether the search's centre is the search itself, not something drawn over it (the list scrolled under). */
const searchOnTop = (win: Page): Promise<boolean> =>
  win.locator('[data-page-search]').evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !!hit && (el === hit || el.contains(hit) || !!hit.closest('[data-slot=input-group]'))
  })

test.describe('фільтри й пошук прилипають зверху', () => {
  test('960×640: сторінка прокручується цілком — заголовок і плитки йдуть угору, ряд фільтрів лишається', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { app, win, rpc, go } = vault
    const token = uid()
    const ids: string[] = []
    for (let i = 0; i < 24; i++)
      ids.push((await rpc('clients.create', { name: `Липкий ${token} ${i}` })).id)
    try {
      await resizeWindow(app, win, 960, 640)
      await go('/clients')
      const scroller = win.locator('[data-page-scroller]')
      // Tiles over the list leave it too little height at 960×640: the page scrolls as one.
      await expect(scroller).toHaveAttribute('data-page-whole', 'true')
      const header = win.locator('[data-slot=page-header]')
      await expect(header).toHaveAttribute('data-sticky', 'true')
      expect(await edgeShown(win)).toBe(false)

      await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
      const search = win.locator('[data-page-search]')
      await expect(search).toBeInViewport()
      await expect.poll(() => searchOnTop(win)).toBe(true)
      // Only the filter row stays: the title went away with the tiles.
      await expect(win.locator('[data-slot=page-header] h1')).not.toBeInViewport()
      const page = (await scroller.boundingBox())!
      const bar = (await win
        .locator('[data-slot=page-header] [data-slot=filter-bar]')
        .boundingBox())!
      expect(bar.y - page.y).toBeGreaterThanOrEqual(8)
      expect(bar.y - page.y).toBeLessThanOrEqual(24)
      await expect.poll(() => edgeShown(win)).toBe(true)
      // A focused field stops under the strip, not behind it (scroll-padding of the page).
      expect(
        await scroller.evaluate((el) => parseFloat(getComputedStyle(el).scrollPaddingTop))
      ).toBeGreaterThan(40)

      // Back at the top: the whole header, no line.
      await scroller.evaluate((el) => el.scrollTo({ top: 0 }))
      await expect(win.locator('[data-slot=page-header] h1')).toBeInViewport()
      await expect.poll(() => edgeShown(win)).toBe(false)
      await expect.poll(async () => (await scrollAreas(win)).nested).toBe(0)
    } finally {
      for (const id of ids) await rpc('clients.remove', id)
    }
  })

  test('список прокручується сам: заголовок на місці, лінія під шапкою — лише коли прокручено', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const token = uid()
    const ids: string[] = []
    for (let i = 0; i < 40; i++)
      ids.push((await rpc('notes.create', { title: `Прокрутка ${token} ${i}` })).id)
    try {
      await go('/notes')
      const scroller = win.locator('[data-page-scroller]')
      await expect(win.locator('[data-slot=page] [data-row-key]').first()).toBeAttached()
      await expect(scroller).not.toHaveAttribute('data-page-whole', 'true')
      await expect(win.locator('[data-slot=page-header]')).not.toHaveAttribute(
        'data-sticky',
        'true'
      )
      expect(await edgeShown(win)).toBe(false)

      // The list's own scroll box (the page's region), scrolled to its end.
      const scrollList = (top: 'end' | 0): Promise<void> =>
        win.evaluate((to) => {
          const list = [...document.querySelectorAll<HTMLElement>('[data-page-scroller] *')].find(
            (el) =>
              /(auto|scroll)/.test(getComputedStyle(el).overflowY) &&
              el.scrollHeight > el.clientHeight + 40
          )
          list?.scrollTo({ top: to === 'end' ? list.scrollHeight : 0 })
        }, top)
      await scrollList('end')
      await expect.poll(() => edgeShown(win)).toBe(true)
      await expect(win.locator('[data-slot=page-header] h1')).toBeInViewport()
      await expect.poll(() => searchOnTop(win)).toBe(true)
      await scrollList(0)
      await expect.poll(() => edgeShown(win)).toBe(false)
    } finally {
      for (const id of ids) await rpc('notes.remove', id)
    }
  })
})
