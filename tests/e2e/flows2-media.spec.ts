import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test, uid, type Vault, type VaultWindow, resizeWindow } from './fixtures'

/**
 * Media flows, round 2 (docs/quality-pass.md §4, §6): an imported image gets its palette in the gallery, the
 * «Колір» filter finds it, «У добірку» puts it on a moodboard; a bookmark link typed without a scheme is saved
 * and opened as https://. RPC only prepares (image bytes) and checks.
 */

const hashPath = (win: Page): Promise<string> =>
  win.evaluate(() => location.hash.slice(1).split('?')[0])
const openParam = (win: Page): Promise<string | null> =>
  win.evaluate(() => new URLSearchParams(location.hash.split('?')[1] ?? '').get('open'))

/** The row of moodboards over the gallery: collapsed until unfolded (the choice is remembered). */
const stripTrigger = (win: Page): ReturnType<Page['getByRole']> =>
  win.getByRole('button', { name: /^Добірки \d+$/ })

/** Unfolds the row of moodboards if it is collapsed (the default, or another test left it so). */
async function unfoldStrip(win: Page): Promise<void> {
  const trigger = stripTrigger(win)
  await expect(trigger).toBeVisible()
  if ((await trigger.getAttribute('aria-expanded')) === 'false') await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
}

/** Puts the row back to its default (collapsed): localStorage is shared by the worker's tests. */
async function resetStripFold(win: Page): Promise<void> {
  await win.evaluate(() => {
    const raw = localStorage.getItem('vault-ui')
    if (!raw) return
    const saved = JSON.parse(raw)
    if (saved.state?.collapsed) delete saved.state.collapsed['designs.moodboards']
    localStorage.setItem('vault-ui', JSON.stringify(saved))
  })
}

/** Draws a solid-colour PNG in the page and imports it as a design (the same path as a pasted screenshot). */
async function importSolidImage(
  win: Page,
  name: string,
  color: string
): Promise<{ id: string; title: string }> {
  return win.evaluate(
    async ([n, c]) => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 120
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 160, 120)
      const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'))
      const data = new Uint8Array(await blob.arrayBuffer())
      const res = await (window as VaultWindow).vault.rpc<{ id: string; title: string }>(
        'designs.importImage',
        {
          source: { kind: 'bytes', name: `${n}.png`, mime: 'image/png', data }
        }
      )
      if (!res.ok || !res.data) throw new Error(res.error)
      return res.data
    },
    [name, color] as const
  )
}

/**
 * The links main was asked to open: a test run opens nothing, it only reports each request (the app's
 * `vault:outside` event, main/system/outside.ts). Returns a reader and the unsubscribe.
 */
async function watchOpenExternal(
  vault: Vault
): Promise<{ opened: () => Promise<string[]>; stop: () => Promise<void> }> {
  await vault.app.evaluate(({ app }) => {
    const g = globalThis as unknown as { __opened: string[] }
    g.__opened = []
    const events: NodeJS.EventEmitter = app
    events.removeAllListeners('vault:outside')
    events.on('vault:outside', (action: string, target: string) => {
      if (action === 'openExternal') g.__opened.push(target)
    })
  })
  return {
    opened: () =>
      vault.app.evaluate(() => (globalThis as unknown as { __opened: string[] }).__opened),
    stop: () =>
      vault.app.evaluate(
        ({ app }) => void (app as NodeJS.EventEmitter).removeAllListeners('vault:outside')
      )
  }
}

test.describe('дизайни: галерея, колір, добірка', () => {
  // The picture file was deleted from the data folder by hand: the tile and the open design say so
  // (MissingFile), not the browser's broken-image icon; the record itself stays.
  test('файл картинки видалено з диска → плитка й дизайн показують «Файл не знайдено»', async ({
    vault
  }) => {
    const { win, rpc, go, app } = vault
    const token = uid()
    const design = await importSolidImage(win, `gone-${token}`, '#00ffff')
    const imagePath: string = (await rpc('designs.get', design.id)).imagePath
    const userData = await app.evaluate(({ app: a }) => a.getPath('userData'))
    rmSync(join(userData, 'data', 'files', imagePath), { force: true })

    await go('/designs')
    const tile = win.locator('[data-slot="card"]').filter({ hasText: design.title })
    await expect(tile.getByRole('img', { name: 'Файл не знайдено' })).toBeVisible()
    await tile.click()
    await expect(
      win.getByRole('dialog').getByRole('img', { name: 'Файл не знайдено' })
    ).toBeVisible()
    await expect(win.getByRole('dialog').getByText('Файл не знайдено')).toBeVisible()
    // The 404s of the deleted file are what this test provokes. Remove the design (the other tests' gallery must
    // not show a dead picture), wait until the gallery has dropped its tile, then forget the 404s.
    await win.keyboard.press('Escape')
    await expect(win.getByRole('dialog')).toBeHidden()
    await rpc('designs.remove', design.id)
    await expect(tile).toBeHidden()
    await win.waitForTimeout(500)
    vault.errors.length = 0
  })

  test('картинка → палітра в галереї → «Колір» лишає лише її → «У добірку» → добірка показує її', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const token = uid()
    const design = await importSolidImage(win, `magenta-${token}`, '#ff00ff')
    expect(design.title).toBe(`magenta ${token}`)
    const board = await rpc('moodboards.create', { title: `Неон ${token}` })

    await go('/designs')
    const tile = win.locator('[data-slot="card"]').filter({ hasText: design.title })
    await expect(tile).toBeVisible()
    // The gallery fills a missing palette in the background.
    await expect
      .poll(async () => (await rpc('designs.get', design.id)).colors, { timeout: 15_000 })
      .toContain('#ff00ff')

    // «Колір» → the magenta swatch → only designs with that colour stay.
    await win.getByRole('button', { name: 'Колір', exact: true }).click()
    const swatches = win.getByRole('radiogroup', { name: 'Фільтр за кольором' })
    await expect(swatches).toBeVisible()
    await swatches.getByRole('radio', { name: '#ff00ff' }).click()
    await expect(swatches).toBeHidden()
    await expect(tile).toBeVisible()
    await expect(win.locator('[data-slot="card"]').filter({ hasText: 'Иконка Vault' })).toHaveCount(
      0
    )
    const filtered: { id: string }[] = await rpc('designs.list', { color: '#ff00ff' })
    expect(filtered.map((d) => d.id)).toContain(design.id)

    // Open it → «У добірку» → our board.
    await tile.click()
    await expect.poll(() => openParam(win)).toBe(design.id)
    await win.getByRole('button', { name: 'У добірку' }).click()
    await win
      .locator('[data-slot="popover-content"]')
      .getByRole('option', { name: new RegExp(board.title) })
      .click()
    await expect(win.getByText(`Дизайн додано в «${board.title}»`).first()).toBeVisible()
    await expect
      .poll(async () => (await rpc('moodboards.details', board.id))?.designs?.length ?? 0)
      .toBe(1)

    // The design is a dialog over the gallery: Esc closes the «У добірку» popover if it is still open, then the
    // dialog itself; «Скинути колір» brings the rest back.
    const dialog = win.getByRole('dialog')
    await expect(async () => {
      await win.keyboard.press('Escape')
      await expect(dialog).toBeHidden({ timeout: 500 })
    }).toPass()
    await win.getByRole('button', { name: 'Скинути колір' }).click()
    await expect(
      win.locator('[data-slot="card"]').filter({ hasText: 'Иконка Vault' }).first()
    ).toBeVisible()

    // The board tile counts it; opening the board shows the design (the row of boards is collapsed by default).
    await unfoldStrip(win)
    const boardTile = win.locator('[data-slot="card"]').filter({ hasText: board.title })
    await expect(boardTile).toContainText('1')
    await boardTile.click()
    await expect.poll(() => hashPath(win)).toBe(`/designs/boards/${board.id}`)
    await expect(win.getByText(design.title).first()).toBeVisible()
  })

  // Boards save themselves (saveModel 'auto'): a new one is created from its typed name, never as an empty
  // «Нова добірка» that leaving the page had to discard.
  test('«Нова добірка» → назва й Enter → добірка відкривається; без назви нічого не створюється', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const title = `Темні дашборди ${uid()}`
    const before: number = await rpc('moodboards.count')
    await go('/designs')
    // The header's button, not a tile of a board with the same name.
    await win
      .getByRole('button', { name: 'Нова добірка', exact: true })
      .and(win.locator(':not([data-card-link])'))
      .click()
    const name = win.getByRole('textbox', { name: 'Нова добірка', exact: true })
    await expect(name).toBeFocused()
    await name.press('Enter')
    expect(await rpc('moodboards.count')).toBe(before)
    await name.fill(title)
    await name.press('Enter')
    await expect.poll(() => hashPath(win)).toMatch(/^\/designs\/boards\//)
    const id = (await hashPath(win)).split('/').pop()!
    await expect(win.locator('[data-save-model="auto"]').first()).toBeVisible()
    await expect(win.getByRole('textbox', { name: 'Назва', exact: true })).toHaveValue(title)
    await expect(win.locator('[data-save]')).toHaveCount(0)
    // Leaving keeps it: nothing to discard.
    await win.getByRole('button', { name: 'Закрити' }).click()
    await expect.poll(() => hashPath(win)).toBe('/designs')
    expect(await rpc('moodboards.count')).toBe(before + 1)
    await rpc('moodboards.remove', id)
  })
})

/** Live moodboards to the trash; returns a restore for the end of the test (the worker's base is shared). */
async function trashAllBoards(rpc: Vault['rpc']): Promise<() => Promise<void>> {
  const ids = ((await rpc('moodboards.list', {})) as { id: string }[]).map((b) => b.id)
  for (const id of ids) await rpc('moodboards.remove', id)
  return async () => {
    for (const id of ids) await rpc('trash.restore', { type: 'moodboard', id })
  }
}

test.describe('дизайни: ряд добірок', () => {
  // The user's complaint: with no boards «Нова добірка» was a lone dashed pill over the filters, and closing a
  // new untouched board silently brought the same pill back.
  test('0 добірок — один рядок із кнопкою; поле назви без назви нічого не створює', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const restore = await trashAllBoards(rpc)
    try {
      await go('/designs')
      const text = win.getByText('Добірок поки немає', { exact: true })
      const button = win.getByRole('button', { name: 'Нова добірка', exact: true })
      await expect(text).toBeVisible()
      await expect(button).toBeVisible()
      const b = (await button.boundingBox())!
      const t = (await text.boundingBox())!
      expect(b.height).toBeLessThanOrEqual(34)
      expect(Math.abs(b.y + b.height / 2 - (t.y + t.height / 2))).toBeLessThanOrEqual(4)
      await expect(win.locator('header [class*="border-dashed"]')).toHaveCount(0)

      // The button opens a name field; Esc closes it and nothing is created.
      await button.click()
      const name = win.getByRole('textbox', { name: 'Нова добірка', exact: true })
      await expect(name).toBeFocused()
      await win.keyboard.press('Escape')
      await expect(name).toBeHidden()
      expect(await hashPath(win)).toBe('/designs')
      await expect(text).toBeVisible()
      expect(await rpc('moodboards.count')).toBe(0)
    } finally {
      await restore()
    }
  })

  // With no boards the «У добірку» popup had a lone separator on top and never said «Добірок поки немає.»
  // (cmdk shows Empty only when nothing matches, and «Нова добірка» always does); a gallery search hid the row.
  test('0 добірок: пошук у галереї не ховає «Нова добірка»; «У добірку» каже, що добірок немає, і створює нову', async ({
    vault
  }) => {
    test.setTimeout(60_000)
    const { win, rpc, go } = vault
    const design = await importSolidImage(win, `solo-${uid()}`, '#00a0ff')
    const restore = await trashAllBoards(rpc)
    let created: string | undefined
    try {
      await go('/designs')
      const newBoard = win.getByRole('button', { name: 'Нова добірка', exact: true })
      await expect(newBoard).toBeVisible()
      await win.locator('[data-page-search]').fill('нічого-такого-немає')
      await expect(newBoard).toBeVisible()
      await win.locator('[data-page-search]').fill('')

      await go(`/designs?open=${design.id}`)
      await win.getByRole('button', { name: 'У добірку' }).click()
      const popup = win.locator('[data-slot="popover-content"]')
      await expect(popup.getByText('Добірок поки немає.', { exact: true })).toBeVisible()
      await expect(popup.locator('[data-slot="command-separator"]')).toHaveCount(0)
      // «Нова добірка» asks for the name first: no board under a default title.
      await popup.getByRole('option', { name: 'Нова добірка' }).click()
      const name = popup.getByRole('textbox', { name: 'Нова добірка', exact: true })
      await expect(name).toBeFocused()
      await name.fill('Сині кнопки')
      await name.press('Enter')
      await expect(win.getByText('Дизайн додано в «Сині кнопки»').first()).toBeVisible()
      await expect.poll(() => rpc('moodboards.count')).toBe(1)
      created = ((await rpc('moodboards.list', {})) as { id: string }[])[0].id
      expect((await rpc('moodboards.details', created))?.designs?.length).toBe(1)
    } finally {
      if (created) await rpc('moodboards.remove', created)
      await rpc('designs.remove', design.id)
      await restore()
    }
  })

  // A compact header: the row is one line until unfolded, so the designs start higher; the choice is remembered.
  test('ряд згорнутий за замовчуванням; розгорнутий чи згорнутий — лишається після переходу й перезапуску', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const board = await rpc('moodboards.create', { title: `Згортання ${uid()}` })
    const trigger = stripTrigger(win)
    const items = win.locator('[data-slot="strip-item"]')
    const reload = async (): Promise<void> => {
      await win.reload()
      await win.waitForLoadState('domcontentloaded')
    }
    try {
      await resetStripFold(win)
      await reload()
      await go('/designs')
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(items).toHaveCount(0)
      // Collapsed, the way to every board stays.
      await expect(win.getByRole('button', { name: 'Усі добірки', exact: true })).toBeVisible()
      await expect(win.getByRole('button', { name: 'Нова добірка', exact: true })).toBeVisible()

      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await expect(items.first()).toBeVisible()
      await go('/ideas')
      await go('/designs')
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await reload()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')

      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await reload()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    } finally {
      await rpc('moodboards.remove', board.id)
    }
  })

  test('30 добірок: 12 у ряду + «ще N», стрілки гортають, «Усі добірки» шукає й відкриває', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const token = uid()
    const ids: string[] = []
    for (let i = 0; i < 30; i++)
      ids.push((await rpc('moodboards.create', { title: `Ряд ${token} ${i}` })).id)
    try {
      const total: number = await rpc('moodboards.count')
      await go('/designs')
      await unfoldStrip(win)
      const items = win.locator('[data-slot="strip-item"]')
      await expect(items).toHaveCount(13)
      await expect(win.getByRole('button', { name: `Усі добірки: ще ${total - 12}` })).toBeVisible()

      const next = win.getByRole('button', { name: 'Наступні добірки' })
      await expect(next).toBeEnabled()
      await expect(items.first()).toBeInViewport()
      await next.click()
      await expect(items.first()).not.toBeInViewport()
      await expect(win.getByRole('button', { name: 'Попередні добірки' })).toBeEnabled()

      await win.getByRole('button', { name: 'Усі добірки', exact: true }).click()
      const dialog = win.getByRole('dialog', { name: 'Усі добірки' })
      await expect(dialog).toBeVisible()
      await dialog.getByRole('searchbox', { name: 'Пошук добірок' }).fill(`Ряд ${token} 7`)
      const found = dialog.locator('[data-slot="card"]')
      await expect(found).toHaveCount(1)
      await found.click()
      await expect.poll(() => hashPath(win)).toBe(`/designs/boards/${ids[7]}`)
      await expect(dialog).toBeHidden()
    } finally {
      for (const id of ids) await rpc('moodboards.remove', id)
    }
  })

  test('обрана добірка — перша в ряду, із зірочкою', async ({ vault }) => {
    const { win, rpc, go } = vault
    // Not empty: favourite boards with designs go before empty favourites (the seed has «Лайм и графит»),
    // and among them the last changed one is first.
    const design = await importSolidImage(win, `fav-${uid()}`, '#22aa66')
    const board = await rpc('moodboards.create', { title: `Обрана ${uid()}` })
    const ref = { type: 'moodboard', id: board.id }
    try {
      await rpc('moodboards.addDesigns', { moodboardId: board.id, designIds: [design.id] })
      await go(`/designs/boards/${board.id}`)
      await win.getByRole('button', { name: 'В обране' }).click()
      await expect.poll(async () => (await rpc('pins.state', ref)).favorite).toBe(true)
      await go('/designs')
      await unfoldStrip(win)
      const first = win.locator('[data-slot="strip-item"]').first()
      await expect(first).toContainText(board.title)
      // The card's ★ (FavoriteMark): an image named «В обраному», not a hidden text.
      await expect(first.getByRole('img', { name: 'В обраному' })).toBeVisible()
    } finally {
      if ((await rpc('pins.state', ref)).favorite)
        await rpc('pins.toggle', { ref, kind: 'favorite' })
      await rpc('moodboards.remove', board.id)
      await rpc('designs.remove', design.id)
    }
  })

  test('плитка дизайну: смужка палітри замість кружків; знімок без назви підписано датою', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    // «clipboard.png» is what a pasted screenshot is called: main stores it without a title.
    const shot = await importSolidImage(win, 'clipboard', '#3366ff')
    expect(shot.title).toBe('')
    try {
      await go('/designs')
      const tile = win
        .locator('[data-slot="card"]')
        .filter({ hasText: /Знімок .+ о \d{2}:\d{2}/ })
        .first()
      await expect(tile).toBeVisible()
      await expect(tile.locator('[data-slot="palette-strip"]')).toHaveCount(1)
      await expect(win.locator('[data-slot="card"] [role="switch"]')).toHaveCount(0)
      await expect(win.getByText('Без назви')).toHaveCount(0)
    } finally {
      await rpc('designs.remove', shot.id)
    }
  })
})

test.describe('закладка: посилання без схеми', () => {
  test('«example.org/…» зберігається й відкривається як https://', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const typed = `example.org/read-${token}`
    const links = await watchOpenExternal(vault)
    try {
      // A bookmark without a link yet (the page's own field takes only links): the link is typed in the record.
      const { id } = await rpc('bookmarks.create', { title: `Стаття ${token}` })
      await go(`/bookmarks?open=${id}`)
      expect(await openParam(win)).toBe(id)
      // Bookmarks save themselves (saveModel 'auto'): editable at once.
      const pane = win.locator('[data-detail-mode]').first()
      await expect(pane).toHaveAttribute('data-detail-mode', 'edit')
      const link = pane.getByRole('textbox', { name: 'Посилання', exact: true })
      await link.fill(typed)
      // Not an error: a bare domain is a link, the scheme is added on save.
      await expect(link).not.toHaveAttribute('aria-invalid', 'true')
      await expect.poll(async () => (await rpc('bookmarks.get', id)).url).toBe(`https://${typed}`)
      // The stored link opens as https://.
      await pane.getByRole('button', { name: 'Відкрити сайт', exact: true }).click()
      await expect.poll(links.opened).toEqual([`https://${typed}`])
    } finally {
      await links.stop()
    }
  })

  test('не посилання («просто текст») — помилка біля поля, нічого не зберігається', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const b = await rpc('bookmarks.create', {
      title: `Курс ${uid()}`,
      url: 'https://example.com/a'
    })
    await go(`/bookmarks?open=${b.id}`)
    const pane = win.locator('[data-detail-mode]').first()
    const link = pane.getByRole('textbox', { name: 'Посилання', exact: true })
    await link.fill('просто текст')
    await expect(link).toHaveAttribute('aria-invalid', 'true')
    await link.blur()
    // The old link stays on the server while the field is invalid.
    await expect
      .poll(async () => (await rpc('bookmarks.get', b.id)).url)
      .toBe('https://example.com/a')
    // The header says so; «Повернути як було» brings the stored link back into the field.
    const status = pane.locator('[data-save-status]')
    await expect(status).toHaveAttribute('data-save-status', 'invalid')
    await status.click()
    await win.getByRole('button', { name: 'Повернути як було' }).click()
    await expect(link).toHaveValue('https://example.com/a')
  })
})

test.describe('добірка: дизайн відкривається на місці', () => {
  test('клік по дизайну відкриває вікно поверх добірки; Esc лишає на добірці', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const design = await importSolidImage(win, `onboard-${token}`, '#6f7ff0')
    const board = await rpc('moodboards.create', { title: `Клік ${token}` })
    await rpc('moodboards.addDesigns', { moodboardId: board.id, designIds: [design.id] })

    await go(`/designs/boards/${board.id}`)
    // A plain click, no hold: dnd starts only after 6px of movement.
    await win
      .locator('[data-slot="card"]')
      .filter({ has: win.locator('img') })
      .first()
      .click()
    const dialog = win.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Назва', exact: true })).toHaveValue(
      design.title
    )
    await expect.poll(() => hashPath(win)).toBe(`/designs/boards/${board.id}`)
    await expect.poll(() => openParam(win)).toBe(design.id)

    await win.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect.poll(() => hashPath(win)).toBe(`/designs/boards/${board.id}`)
  })
})

test.describe('вставка з буфера', () => {
  test('Ctrl+V показує превью: «Скасувати» нічого не додає, «Додати в галерею» — додає', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const count = async (): Promise<number> => ((await rpc('designs.list', {})) as unknown[]).length
    await go('/designs')
    const paste = (): Promise<void> =>
      win.evaluate(async () => {
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 400
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = '#e8930c'
        ctx.fillRect(0, 0, 640, 400)
        const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'))
        const dt = new DataTransfer()
        dt.items.add(new File([blob], 'screenshot.png', { type: 'image/png' }))
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt }))
      })
    const before = await count()
    const dialog = win.getByRole('dialog', { name: 'Додати картинку?' })

    await paste()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('640 × 400')
    await dialog.getByRole('button', { name: 'Скасувати' }).click()
    await expect(dialog).toBeHidden()
    expect(await count()).toBe(before)

    await paste()
    await dialog.getByRole('button', { name: 'Додати в галерею' }).click()
    await expect.poll(count).toBe(before + 1)
  })
})

test.describe('добірка: зв’язки поруч із дизайнами', () => {
  test('«Показати ще» перебудовує сітку одним кроком, без проміжного кадру', async ({ vault }) => {
    const { app, win, go, rpc } = vault
    await resizeWindow(app, win, 1400, 900)
    const ids: string[] = await win.evaluate(async () => {
      const out: string[] = []
      for (let i = 0; i < 10; i++) {
        const c = document.createElement('canvas')
        c.width = 400
        c.height = 300
        const x = c.getContext('2d')!
        x.fillStyle = ['#f4f4f0', '#335533', '#6f7ff0', '#e8930c', '#555', '#d4f542'][i % 6]
        x.fillRect(0, 0, 400, 300)
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
        const res = await (window as VaultWindow).vault.rpc<{ id: string; title: string }>(
          'designs.importImage',
          {
            source: {
              kind: 'bytes',
              name: `vt ${i}.png`,
              mime: 'image/png',
              data: new Uint8Array(await blob.arrayBuffer())
            }
          }
        )
        out.push(res.data?.id ?? '')
      }
      return out
    })
    const board = await rpc('moodboards.create', { title: 'VT' })
    await rpc('moodboards.addDesigns', { moodboardId: board.id, designIds: ids })
    for (const id of ids)
      await rpc('links.create', {
        fromType: 'moodboard',
        fromId: board.id,
        toType: 'design',
        toId: id
      })
    await go(`/designs/boards/${board.id}`)
    await expect(win.getByRole('button', { name: /Показати ще/ })).toBeVisible()
    // Tile positions sampled after each painted frame for 0.7 s: the old layout, then the new one — no frame
    // in between with rows stretched by the taller aside (the «blinking» of every picture).
    const moves = await win.evaluate(async () => {
      const tile = (): string =>
        [...document.querySelectorAll('[data-slot="card"]')]
          .map((e) => {
            const r = e.getBoundingClientRect()
            return `${Math.round(r.x)},${Math.round(r.y)}`
          })
          .join('|')
      const frame = (): Promise<void> =>
        new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
      // Start from a settled page: pictures and the aside may still be landing right after navigation.
      let last = tile()
      for (let calm = performance.now(); performance.now() - calm < 300;) {
        await frame()
        const now = tile()
        if (now !== last) {
          last = now
          calm = performance.now()
        }
      }
      const seen: string[] = ['start ' + last]
      ;(
        [...document.querySelectorAll('button')].find((b) =>
          b.textContent?.startsWith('Показати ще')
        ) as HTMLButtonElement
      ).click()
      const t0 = performance.now()
      while (performance.now() - t0 < 700) {
        await frame()
        const now = tile()
        if (now !== last) {
          last = now
          seen.push(`${Math.round(performance.now() - t0)}ms ` + now)
        }
      }
      return seen
    })
    expect(moves.length - 1).toBeLessThanOrEqual(1)
  })
})

test.describe('ряд добірок', () => {
  test('мишею: перетягування й колесо гортають ряд, а клік після перетягування не відкриває добірку', async ({
    vault
  }) => {
    const { app, win, rpc, go } = vault
    await resizeWindow(app, win, 1200, 800)
    for (let i = 0; i < 12; i++) await rpc('moodboards.create', { title: `Ряд ${i} ${uid()}` })
    await go('/designs')
    await unfoldStrip(win)
    const row = win
      .locator('[data-slot="strip-item"]')
      .first()
      .locator('xpath=ancestor::div[contains(@class,"overflow-x-auto")][1]')
    await expect(row).toBeVisible()
    const left = (): Promise<number> => row.evaluate((el) => el.scrollLeft)
    expect(await left()).toBe(0)
    // The page is still settling after the route change (the stagger, the strip's own measuring, a window resized
    // by the previous test): a box taken mid-move put the pointer beside the row. Wait for the row to hold still
    // and be scrollable, then measure.
    await expect.poll(() => row.evaluate((el) => el.scrollWidth > el.clientWidth + 200)).toBe(true)
    let prev = ''
    await expect
      .poll(async () => {
        const now = JSON.stringify(await row.boundingBox())
        const same = now === prev
        prev = now
        return same
      })
      .toBe(true)

    const box = (await row.boundingBox())!
    const y = box.y + box.height / 2
    await win.mouse.move(box.x + box.width - 60, y)
    await win.mouse.down()
    await win.mouse.move(box.x + box.width - 260, y, { steps: 8 })
    await win.mouse.move(box.x + box.width - 460, y, { steps: 8 })
    await win.mouse.up()
    await expect.poll(left).toBeGreaterThan(200)
    // The drag ended over a tile: it stays a drag, the board doesn't open.
    await win.waitForTimeout(300)
    await expect.poll(() => hashPath(win)).toBe('/designs')

    // The wheel from a known place. After a drag the row coasts as far as the pointer's last speed says, and the
    // speed of synthetic moves is their timing (it differed run to run: 558 / 743 px of 1546). At the row's end
    // the wheel rightly goes to the page — and the row didn't move.
    await row.evaluate((el) => el.scrollTo({ left: 0, behavior: 'instant' }))
    await expect.poll(left).toBe(0)
    await win.mouse.move(box.x + box.width / 2, y)
    await win.mouse.wheel(0, 300)
    await expect.poll(left).toBeGreaterThan(0)
  })
})

test.describe('відео в дизайні', () => {
  test('свій плеєр: клік по шкалі перемотує, гучність рухається', async ({ vault }) => {
    const { win, go } = vault
    const id: string = await win.evaluate(async () => {
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 180
      const x = c.getContext('2d')!
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' })
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.start()
      for (let i = 0; i < 60; i++) {
        x.fillStyle = `hsl(${i * 6},70%,50%)`
        x.fillRect(0, 0, 320, 180)
        await new Promise((r) => setTimeout(r, 33))
      }
      rec.stop()
      await new Promise((r) => (rec.onstop = r))
      const data = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer())
      const res = await (window as VaultWindow).vault.rpc<{ id: string; title: string }>(
        'designs.importImage',
        {
          source: { kind: 'bytes', name: 'clip.webm', mime: 'video/webm', data }
        }
      )
      return res.data?.id ?? ''
    })
    await go(`/designs?open=${id}`)
    const dialog = win.getByRole('dialog')
    // A design saves itself (saveModel 'auto'): always editable, the player works there too.
    await expect(dialog.locator('[data-save-model="auto"]').first()).toBeVisible()
    const video = dialog.locator('video')
    // After the heavy image tests the first read of a new file from disk can take a while.
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 25_000 })
      .toBeGreaterThan(0)

    const position = dialog.getByRole('slider', { name: 'Позиція у відео' })
    await expect(position).toBeEnabled()
    const track = position.locator('xpath=ancestor::*[@data-slot="slider"][1]')
    const box = (await track.boundingBox())!
    await win.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2)
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0.2)

    const volume = dialog.getByRole('slider', { name: 'Гучність' })
    await volume.focus()
    await win.keyboard.press('ArrowLeft')
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.volume)).toBeLessThan(1)
  })
})
