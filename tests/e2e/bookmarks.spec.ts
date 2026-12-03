import type { Locator, Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * «Закладки»: a link pasted into the page's field is saved at once and gets the site's own title (from the
 * pretend internet of VAULT_FAKE_LINK_META — never a real request); the same link again is «Вже збережено»;
 * «Плитки» / «Список» is remembered; «У читанні» brings status and progress; «Назва» sorts.
 */

/** Pastes text into a field the way Ctrl+V does (no shared clipboard: it belongs to the person). */
async function paste(field: Locator, text: string): Promise<void> {
  await field.focus()
  await field.evaluate((el, t) => {
    const data = new DataTransfer()
    data.setData('text/plain', t)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
  }, text)
}

const tiles = (win: Page): Locator => win.locator('[data-bookmark-tile]')

test.describe('закладки: поле «Вставте посилання…»', () => {
  test('вставлене посилання зберігається одразу, назва — із сайту; повтор — «Вже збережено»', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const host = `t${uid()}.example.com`
    await go('/bookmarks')
    const field = win.locator('[data-new-link]')
    await paste(field, `https://${host}/article?utm_source=feed`)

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
