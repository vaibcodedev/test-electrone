import type { Locator, Page } from '@playwright/test'
import { expect, test, uid, type Rpc } from './fixtures'

/**
 * «Плитки / Список» of text collections (Нотатки, ШІ-база, Проблеми, Ідеї): tiles by default, the choice remembered
 * per page; a tile opens its record and the collection stands as the list beside it; ★ «В обраному» and the record
 * menu (right click and «⋯») work on a tile as on a row. The view is set at the start of each test: it lives in the
 * UI store, shared with the other tests of the worker.
 */

interface Kind {
  path: string
  type: 'note' | 'claude' | 'problem' | 'idea'
  tile: string
  create: (rpc: Rpc, title: string) => Promise<{ id: string }>
  /** A line of the record's text the tile previews (markdown stripped). */
  preview: string
}

const KINDS: Kind[] = [
  {
    path: '/notes',
    type: 'note',
    tile: '[data-note-tile]',
    create: (rpc, title) => rpc('notes.create', { title, body: '## План\n\n**Жирний** рядок' }),
    preview: 'План Жирний рядок'
  },
  {
    path: '/claude',
    type: 'claude',
    tile: '[data-claude-tile]',
    create: (rpc, title) =>
      rpc('claude.create', { kind: 'prompt', title, content: 'Переглянь **дифф**' }),
    preview: 'Переглянь дифф'
  },
  {
    path: '/problems',
    type: 'problem',
    tile: '[data-problem-tile]',
    create: (rpc, title) =>
      rpc('problems.create', {
        title,
        resolved: false,
        solution: 'Додати `touch-action: manipulation` до кнопки'
      }),
    preview: 'Додати touch-action: manipulation до кнопки'
  },
  {
    path: '/ideas',
    type: 'idea',
    tile: '[data-idea-tile]',
    create: (rpc, title) => rpc('ideas.create', { title, body: 'Опис *ідеї*' }),
    preview: 'Опис ідеї'
  }
]

const view = (win: Page, name: 'Плитки' | 'Список'): Locator => win.getByRole('radio', { name })

for (const k of KINDS) {
  test.describe(`${k.path}: плитки`, () => {
    test('плитки за замовчуванням і запам’ятовуються; плитка відкриває запис, поруч — список', async ({
      vault
    }) => {
      const { win, rpc, go } = vault
      const title = `Плитка ${uid()}`
      const record = await k.create(rpc, title)
      await go(k.path)
      await view(win, 'Плитки').click()
      const tile = win.locator(k.tile).filter({ hasText: title })
      await expect(tile).toBeVisible()
      // The preview is plain text: no markdown marks on screen.
      await expect(tile).toContainText(k.preview)

      // «Список» is remembered across pages.
      await view(win, 'Список').click()
      await expect(win.locator(k.tile)).toHaveCount(0)
      await go('/')
      await go(k.path)
      await expect(view(win, 'Список')).toHaveAttribute('aria-checked', 'true')
      await expect(win.locator(k.tile)).toHaveCount(0)
      await view(win, 'Плитки').click()

      // A click anywhere on the tile opens the record; beside it the same records stand as the list.
      const box = (await tile.boundingBox())!
      await win.mouse.click(box.x + box.width / 2, box.y + box.height - 12)
      await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${record.id}`)
      await expect(win.locator(k.tile)).toHaveCount(0)
      await win.keyboard.press('Escape')
      await expect(tile).toBeVisible()
    })

    test('★ і меню запису на плитці: правий клік і «⋯»', async ({ vault }) => {
      const { win, rpc, go } = vault
      const title = `Меню ${uid()}`
      const record = await k.create(rpc, title)
      await rpc('pins.toggle', { ref: { type: k.type, id: record.id }, kind: 'favorite' })
      await go(k.path)
      await view(win, 'Плитки').click()
      const tile = win.locator(k.tile).filter({ hasText: title })
      await expect(tile.getByRole('img', { name: 'В обраному' })).toBeVisible()

      await tile.click({ button: 'right', position: { x: 40, y: 120 } })
      const menu = win.locator('[data-record-menu-content]')
      await expect(menu).toBeVisible()
      await expect(win.getByRole('menuitem', { name: 'Відкрити', exact: true })).toBeVisible()
      await win.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)

      await tile.getByRole('button', { name: `Дії: ${title}` }).click()
      await expect(menu).toBeVisible()
      await win.getByRole('menuitem', { name: 'Прибрати з обраного', exact: true }).click()
      await expect(tile.getByRole('img', { name: 'В обраному' })).toHaveCount(0)
    })
  })
}

test('tiles keep their place after a record opened beside them is closed, and after «Назад»', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const tag = uid()
  for (let i = 0; i < 40; i++) await rpc('ideas.create', { title: `Місце ${tag} ${i}` })
  await go('/ideas')
  await view(win, 'Плитки').click()
  const tiles = win.locator('[data-idea-tile]')
  await expect(tiles.first()).toBeVisible()
  // The tiles' own scroll box (or the page's, when the page scrolls as one).
  const scroller = (): Promise<number> =>
    tiles.first().evaluate((el) => {
      let p = el.parentElement
      while (
        p &&
        !(p.scrollHeight > p.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(p).overflowY))
      )
        p = p.parentElement
      return p ? Math.round(p.scrollTop) : -1
    })
  await tiles.first().evaluate((el) => {
    let p = el.parentElement
    while (
      p &&
      !(p.scrollHeight > p.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(p).overflowY))
    )
      p = p.parentElement
    if (p) p.scrollTop = 600
  })
  await expect.poll(scroller).toBe(600)
  // A tile in view: it opens beside the list (the list stands as rows there).
  const visible = await tiles.evaluateAll((els) =>
    els.findIndex((e) => {
      const r = e.getBoundingClientRect()
      return r.top > 200 && r.bottom < window.innerHeight - 20
    })
  )
  const box = (await tiles.nth(visible).boundingBox())!
  await win.mouse.click(box.x + box.width / 2, box.y + box.height - 12)
  await expect.poll(() => win.evaluate(() => location.hash)).toContain('open=')
  await expect(tiles).toHaveCount(0)
  await win.keyboard.press('Escape')
  await expect(tiles.first()).toBeVisible()
  await expect.poll(scroller).toBeGreaterThan(450)
  expect(await scroller()).toBeLessThan(750)

  // Away to a record page and back with «Назад»: the same place again.
  const at = await scroller()
  await go('/')
  await win.evaluate(() => history.back())
  await expect(tiles.first()).toBeVisible()
  await expect.poll(async () => Math.abs((await scroller()) - at)).toBeLessThan(8)
  // Leave the list at its top: the next tests open /ideas by the address (a POP navigation, as «Назад»). After
  // the moment the restored place is held (useListPlace), or it scrolls back.
  await win.waitForTimeout(1000)
  await tiles.first().evaluate((el) => {
    let p = el.parentElement
    while (
      p &&
      !(p.scrollHeight > p.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(p).overflowY))
    )
      p = p.parentElement
    if (p) p.scrollTop = 0
  })
  await expect.poll(scroller).toBe(0)
  await go('/')
})
