import type { Locator, Page } from '@playwright/test'
import { expect, test, uid, type VaultWindow } from './fixtures'

/**
 * Media tiles on RecordCard `layout="media"` (docs/design-system.md §10 «Картка запису» → Медіа): the whole tile
 * opens the record, quick actions over the picture's corner show on hover and keyboard focus and come after the
 * name in Tab order, the record menu works from the right click and «⋯», a badge on the picture opens the record
 * too.
 */

const tile = (win: Page, title: string): Locator =>
  win.locator('[data-card="record"]').filter({ hasText: title }).first()
const overlayOpacity = (t: Locator): Promise<string> =>
  t
    .locator('[data-slot="record-card-overlay"]')
    .first()
    .evaluate((el) => getComputedStyle(el).opacity)
const openParam = (win: Page): Promise<string | null> =>
  win.evaluate(() => new URLSearchParams(location.hash.split('?')[1] ?? '').get('open'))
const hashPath = (win: Page): Promise<string> =>
  win.evaluate(() => location.hash.slice(1).split('?')[0])

async function importImage(win: Page, name: string): Promise<{ id: string; title: string }> {
  return win.evaluate(async (n) => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 240
    const g = c.getContext('2d')!
    g.fillStyle = '#3366ff'
    g.fillRect(0, 0, 320, 240)
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
    const data = new Uint8Array(await blob.arrayBuffer())
    const res = await (window as VaultWindow).vault.rpc<{ id: string; title: string }>(
      'designs.importImage',
      {
        source: { kind: 'bytes', name: `${n}.png`, mime: 'image/png', data }
      }
    )
    if (!res.ok || !res.data) throw new Error(res.error)
    return res.data
  }, name)
}

test('галерея: дії над кутом картинки — при наведенні й з клавіатури, після назви; «У кошик» прибирає', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const design = await importImage(win, `tile-${uid()}`)
  await go('/designs')
  const card = tile(win, design.title)
  await expect(card).toBeVisible()
  await win.mouse.move(0, 0)
  await expect.poll(() => overlayOpacity(card)).toBe('0')
  await card.hover()
  await expect.poll(() => overlayOpacity(card)).toBe('1')

  // Keyboard: the name first, then the actions on the picture.
  await win.mouse.move(0, 0)
  await card.locator('[data-card-link]').focus()
  await expect.poll(() => overlayOpacity(card)).toBe('1')
  await win.keyboard.press('Tab')
  await expect(card.getByRole('button', { name: 'Показати в папці' })).toBeFocused()
  await win.keyboard.press('Tab')
  await expect(card.getByRole('button', { name: 'У кошик' })).toBeFocused()
  await win.keyboard.press('Tab')
  await expect(card.getByRole('button', { name: `Дії: ${design.title}` })).toBeFocused()

  // A click anywhere on the tile opens the design.
  await card.click({ position: { x: 40, y: 40 } })
  await expect.poll(() => openParam(win)).toBe(design.id)
  const dialog = win.getByRole('dialog')
  // A design saves itself (saveModel 'auto'): its title is a field at once.
  await expect(dialog.getByRole('textbox', { name: 'Назва', exact: true })).toHaveValue(
    design.title
  )
  // Esc first closes whatever inner popover still holds focus, then the dialog (as in flows2-media).
  await expect(async () => {
    await win.keyboard.press('Escape')
    await expect(dialog).toBeHidden({ timeout: 500 })
  }).toPass()
  await expect.poll(() => openParam(win)).toBeNull()

  await card.hover()
  await card.getByRole('button', { name: 'У кошик' }).click()
  await expect(win.getByText('Дизайн переміщено в кошик').first()).toBeVisible()
  await expect(tile(win, design.title)).toHaveCount(0)
  expect((await rpc('designs.list', {})).map((d: { id: string }) => d.id)).not.toContain(design.id)
})

test('портфоліо: плитка відкриває кейс і стає вибраною; правий клік — меню кейсу', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const c = await rpc('cases.create', { title: `Кейс ${uid()}`, niche: 'Лендинг' })
  try {
    await go('/freelance/portfolio')
    const card = tile(win, c.title)
    await card.click({ position: { x: 60, y: 40 } })
    await expect.poll(() => openParam(win)).toBe(c.id)
    await expect(card).toHaveAttribute('data-selected', 'true')
    await expect(card.locator('[data-card-link]')).toHaveAttribute('aria-current', 'true')
    // The niche badge keeps its tooltip and still opens the case.
    await expect(card.getByTitle('Тип завдання: Лендинг')).toBeVisible()

    await card.click({ button: 'right' })
    await expect(win.locator('[data-record-menu-content]')).toBeVisible()
    await win.keyboard.press('Escape')
  } finally {
    await rpc('cases.remove', c.id)
  }
})

test('компонент малюється в пісочниці прев’ю (CSP і CORS зібраного застосунку)', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const text = `Привіт ${uid()}`
  const ok = await rpc('components.create', {
    title: `Робочий ${uid()}`,
    code: `export default () => <div className="p-4">${text}</div>`,
    language: 'tsx'
  })
  try {
    await go(`/components/${ok.id}`)
    const frame = win.frameLocator('iframe[title="Прев’ю компонента"]').first()
    await expect(frame.getByText(text)).toBeVisible({ timeout: 15_000 })
  } finally {
    await rpc('components.remove', ok.id)
  }
})

test('компоненти: «⋯» над прев’ю, бейдж помилки відкриває компонент', async ({ vault }) => {
  const { win, rpc, go } = vault
  const broken = await rpc('components.create', {
    title: `Зламаний ${uid()}`,
    code: 'export default () => <div>{',
    language: 'tsx'
  })
  try {
    await go('/components')
    const card = tile(win, broken.title)
    await expect(card).toBeVisible()
    const badge = card.getByText('Помилка в коді')
    await expect(badge).toBeVisible({ timeout: 15_000 })

    await card.hover()
    const more = card.getByRole('button', { name: `Дії: ${broken.title}` })
    await expect.poll(() => overlayOpacity(card)).toBe('1')
    await more.click()
    await expect(win.locator('[data-record-menu-content]')).toBeVisible()
    await win.keyboard.press('Escape')

    await badge.click()
    await expect.poll(() => hashPath(win)).toBe(`/components/${broken.id}`)
  } finally {
    await rpc('components.remove', broken.id)
  }
})
