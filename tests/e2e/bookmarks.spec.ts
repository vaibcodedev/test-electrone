import type { Locator, Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * «Закладки»: a link put into the page's field is saved by Enter and gets the site's own title (from the
 * pretend internet of VAULT_FAKE_LINK_META — never a real request); the same link again is «Вже збережено»;
 * «Плитки» / «Список» is remembered; «У читанні» brings status and progress; «Назва» sorts.
 */

const tiles = (win: Page): Locator => win.locator('[data-bookmark-tile]')

test.describe('закладки: поле «Вставте посилання…»', () => {
  test('посилання зберігається по Enter, назва — із сайту; повтор — «Вже збережено»', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const host = `t${uid()}.example.com`
    await go('/bookmarks')
    const field = win.locator('[data-new-link]')
    await field.fill(`https://${host}/article?utm_source=feed`)
    await field.press('Enter')

    const toast = win.locator('[data-sonner-toast]').filter({ hasText: 'Закладку додано' })
    await expect(toast).toBeVisible()
    await expect(field).toHaveValue('')
    // utm_* is dropped; the title is the host first, then the site's own one.
    const [saved] = await rpc('bookmarks.list', { search: host })
    expect(saved.url).toBe(`https://${host}/article`)
    await expect
      .poll(async () => (await rpc('bookmarks.get', saved.id)).title)
      .toBe(`Сторінка ${host}`)
    await expect(tiles(win).filter({ hasText: `Сторінка ${host}` })).toBeVisible()
    const fetched = await rpc('bookmarks.get', saved.id)
    expect(fetched.description).toContain(host)
    expect(fetched.imagePath).toBeTruthy()
    expect(fetched.reading).toBe(false)

    // The same link typed differently (http, www, a slash at the end) — nothing new.
    await field.fill(`http://www.${host}/article/`)
    await field.press('Enter')
    const again = win.locator('[data-sonner-toast]').filter({ hasText: 'Вже збережено' })
    await expect(again).toBeVisible()
    expect(await rpc('bookmarks.list', { search: host })).toHaveLength(1)
    await again.getByRole('button', { name: 'Відкрити' }).click()
    await expect
      .poll(() => win.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('open')))
      .toBe(saved.id)
  })

  test('не посилання — Enter пояснює помилку і нічого не створює', async ({ vault }) => {
    const { win, rpc, go } = vault
    const before = (await rpc('bookmarks.counts', {})).byKind
    await go('/bookmarks')
    const field = win.locator('[data-new-link]')
    await field.fill('просто текст')
    await field.press('Enter')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(win.getByText('Потрібне посилання на сайт')).toBeVisible()
    expect((await rpc('bookmarks.counts', {})).byKind).toEqual(before)
  })
})

test.describe('закладки: вигляд і порядок', () => {
  test('«Список» / «Плитки» запам’ятовується; «Назва» сортує за абеткою', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = uid()
    for (const letter of ['Б', 'В', 'А'])
      await rpc('bookmarks.create', {
        title: `${letter} ${token}`,
        url: `https://x${token}.test/${letter}`
      })
    await go('/bookmarks')
    await win.locator('[data-page-search]').fill(token)
    await expect(tiles(win)).toHaveCount(3)

    await win.getByRole('combobox', { name: 'Порядок' }).click()
    await win.getByRole('option', { name: 'Назва' }).click()
    await expect
      .poll(async () => (await tiles(win).allInnerTexts()).map((t) => t.trim()[0]))
      .toEqual(['А', 'Б', 'В'])

    await win.getByRole('radio', { name: 'Список' }).click()
    await expect(win.locator('[data-bookmark-row]')).toHaveCount(3)
    await expect(tiles(win)).toHaveCount(0)
    // Remembered: another page and back.
    await go('/ideas')
    await go('/bookmarks')
    await expect(win.getByRole('radio', { name: 'Список' })).toHaveAttribute('aria-checked', 'true')
    await expect(win.locator('[data-bookmark-row]').first()).toBeVisible()
    await win.getByRole('radio', { name: 'Плитки' }).click()
    await expect(tiles(win).first()).toBeVisible()
  })
})

test.describe('закладки: «У читанні»', () => {
  test('перемикач показує статус і прогрес; вимкнений ховає їх і не стирає', async ({ vault }) => {
    const { win, rpc, go } = vault
    const b = await rpc('bookmarks.create', {
      title: `Читання ${uid()}`,
      url: 'https://noimage.example.net/read'
    })
    await go(`/bookmarks?open=${b.id}`)
    const pane = win.locator('[data-detail-mode]').first()
    await pane.locator('[data-edit-detail]').click()
    await expect(pane).toHaveAttribute('data-detail-mode', 'edit')
    const status = pane.getByText('Статус', { exact: true })
    await expect(status).toHaveCount(0)

    await pane.locator('[data-reading-switch]').click()
    await expect(status).toBeVisible()
    await expect(pane.getByText('Прогрес', { exact: true })).toBeVisible()
    await pane.getByRole('radio', { name: 'Читаю' }).click()
    await expect.poll(async () => (await rpc('bookmarks.get', b.id)).status).toBe('in_progress')

    await pane.locator('[data-reading-switch]').click()
    await expect(status).toHaveCount(0)
    const off = await rpc('bookmarks.get', b.id)
    expect(off.reading).toBe(false)
    // Off keeps the values: on again brings them back.
    expect(off.status).toBe('in_progress')
    await pane.locator('[data-save]').click()
    await expect(pane).toHaveAttribute('data-detail-mode', 'view')
  })
})

test.describe('закладки: вигляд плитки', () => {
  test('з картинкою — плитка з обкладинкою, без неї — компактна текстова', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const withImage = await rpc('bookmarks.createFromUrl', {
      url: `https://img${token}.example.com/a`
    })
    const text = await rpc('bookmarks.createFromUrl', {
      url: `https://noimage.t${token}.example.net/b`
    })
    await expect
      .poll(async () => (await rpc('bookmarks.get', withImage.bookmark.id)).imagePath)
      .toBeTruthy()
    await expect
      .poll(async () => (await rpc('bookmarks.get', text.bookmark.id)).metaFetchedAt)
      .toBeTruthy()
    await go('/bookmarks')
    await win.locator('[data-page-search]').fill(token)
    await expect(tiles(win)).toHaveCount(2)
    await expect(tiles(win).filter({ has: win.locator('[data-slot=link-preview]') })).toHaveCount(1)
    await expect(win.locator('[data-bookmark-tile][data-tile-kind=media]')).toHaveCount(1)
    const plain = win.locator('[data-bookmark-tile][data-tile-kind=text]')
    await expect(plain).toHaveCount(1)
    await expect(plain.locator('[data-slot=link-preview]')).toHaveCount(0)
    // Not reading: no status and no progress line.
    await expect(plain.locator('[role=progressbar]')).toHaveCount(0)
  })
})

test.describe('закладки: без посилання', () => {
  test('«Додати посилання» зберігає адресу по Enter і читає сайт', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const stub = await rpc('bookmarks.create', { title: `Без адреси ${token}`, url: '' })
    await go('/bookmarks')
    await win.locator('[data-page-search]').fill(token)
    const tile = tiles(win).filter({ hasText: `Без адреси ${token}` })
    await expect(tile.locator('[data-add-link]')).toBeVisible()
    await tile.locator('[data-add-link]').click()
    const field = win.getByRole('textbox', { name: 'Адреса сайту' })
    await field.fill('не посилання')
    await field.press('Enter')
    await expect(win.getByText('Не схоже на посилання')).toBeVisible()
    expect((await rpc('bookmarks.get', stub.id)).url).toBe('')
    await field.fill(`https://noimage.s${token}.example.net/x`)
    await field.press('Enter')
    await expect
      .poll(async () => (await rpc('bookmarks.get', stub.id)).url)
      .toBe(`https://noimage.s${token}.example.net/x`)
    await expect.poll(async () => (await rpc('bookmarks.get', stub.id)).metaFetchedAt).toBeTruthy()
    await expect(tile.locator('[data-add-link]')).toHaveCount(0)
  })

  test('порожні заготовки прибираються підтвердженням, чужі записи лишаються', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const mine = await rpc('bookmarks.create', { title: `Моя без адреси ${uid()}`, url: '' })
    const stub = await rpc('bookmarks.create', { title: 'Нова закладка', url: '' })
    await go('/bookmarks')
    const notice = win.locator('[data-empty-stubs]')
    await expect(notice).toBeVisible()
    await notice.getByRole('button', { name: 'Прибрати' }).click()
    await win
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Прибрати', exact: true })
      .click()
    await expect(notice).toHaveCount(0)
    expect(await rpc('bookmarks.emptyCount')).toBe(0)
    expect(await rpc('bookmarks.get', stub.id)).toBeNull()
    expect((await rpc('bookmarks.get', mine.id)).title).toBe(mine.title)
  })
})

test.describe('закладки: своя картинка', () => {
  test('файл стає обкладинкою, «Оновити дані сайту» її не міняє, «Прибрати свою» повертає сайтову', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const made = await rpc('bookmarks.createFromUrl', { url: `https://own${token}.example.com/p` })
    const id = made.bookmark.id
    await expect.poll(async () => (await rpc('bookmarks.get', id)).imagePath).toBeTruthy()
    const siteImage = (await rpc('bookmarks.get', id)).imagePath

    await go(`/bookmarks?open=${id}`)
    const pane = win.locator('[data-detail-mode]').first()
    await pane.locator('[data-edit-detail]').click()
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    )
    await pane
      .locator('[data-bookmark-image-input]')
      .setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: png })
    await expect.poll(async () => (await rpc('bookmarks.get', id)).imageCustom).toBe(true)
    const own = (await rpc('bookmarks.get', id)).imagePath
    expect(own).not.toBe(siteImage)

    await rpc('bookmarks.refreshMeta', id)
    expect((await rpc('bookmarks.get', id)).imagePath).toBe(own)

    await pane.getByRole('button', { name: 'Прибрати свою' }).click()
    await expect.poll(async () => (await rpc('bookmarks.get', id)).imageCustom).toBe(false)
    await expect
      .poll(async () => {
        const b = await rpc('bookmarks.get', id)
        return !!b.imagePath && b.imagePath !== own
      })
      .toBe(true)
  })
})

test.describe('закладки: «Оновити іконки»', () => {
  test('сайт лише з SVG-значком отримує іконку (PNG), кнопка неактивна, поки вимкнено «Підтягувати дані сайтів»', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const token = uid()
    await rpc('settings.update', { fetchLinkMeta: false })
    try {
      // Saved while the setting is off: nothing was read, no icon.
      const svg = await rpc('bookmarks.createFromUrl', {
        url: `https://svgicon.s${token}.example.com/`
      })
      const none = await rpc('bookmarks.createFromUrl', {
        url: `https://noicon.n${token}.example.com/`
      })
      expect((await rpc('bookmarks.get', svg.bookmark.id)).faviconPath).toBeNull()

      await go('/settings#bookmarks')
      const button = win.locator('[data-refresh-icons]')
      await expect(button).toBeDisabled()
      await win.locator('[data-fetch-link-meta]').click()
      await expect(button).toBeEnabled()
      await button.click()

      await expect(
        win.locator('[data-sonner-toast]').filter({ hasText: /Знайдено іконок: \d+ з \d+/ })
      ).toBeVisible({ timeout: 30_000 })
      // The SVG became a PNG in Vault's files; the site without any icon keeps its letter.
      expect((await rpc('bookmarks.get', svg.bookmark.id)).faviconPath).toMatch(/\.png$/)
      const plain = await rpc('bookmarks.get', none.bookmark.id)
      expect(plain.faviconPath).toBeNull()
      expect(plain.metaFetchedAt).not.toBeNull()
    } finally {
      await rpc('settings.update', { fetchLinkMeta: true })
    }
  })
})
