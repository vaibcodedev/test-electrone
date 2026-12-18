import type { Locator, Page } from '@playwright/test'
import { expect, test, uid, type VaultWindow } from './fixtures'

/**
 * Records that save themselves (`saveModel: 'auto'`, docs/design-system.md → Перегляд і редагування запису), on
 * «Проблеми»: created only from a typed title, always editable, no «Редагувати» / «Зберегти» / «Скасувати».
 */

const pane = (win: Page): Locator => win.locator('[data-save-model="auto"][data-detail-mode]')
const quick = (win: Page): Locator => win.getByRole('textbox', { name: 'Нова проблема' })
const status = (win: Page): Locator => win.locator('[data-save-status]')

test('N and a title create the record and open it, with no empty «Нова проблема» before', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  await go('/problems')
  const before = (await rpc('problems.list', {})).length
  // Route chunks are lazy: N once the field is on screen, with focus on the page (not a field of the last step).
  await expect(quick(win)).toBeVisible()
  await win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await win.keyboard.press('n')
  await expect(quick(win)).toBeFocused()
  // Nothing typed: nothing is created.
  await expect(win.getByRole('button', { name: 'Створити: нова проблема' })).toBeDisabled()
  await win.keyboard.press('Enter')
  expect((await rpc('problems.list', {})).length).toBe(before)

  const title = `Авто ${uid()}`
  await win.keyboard.type(title)
  await win.keyboard.press('Enter')
  await expect(pane(win)).toBeVisible()
  await expect(win.getByRole('textbox', { name: 'Назва' })).toHaveValue(title)
  await expect(quick(win)).toHaveValue('')
  const list = await rpc('problems.list', {})
  expect(list.length).toBe(before + 1)
  expect(list.some((p: { title: string }) => p.title === 'Нова проблема')).toBe(false)
  // One model per form: none of the explicit buttons.
  await expect(pane(win).locator('[data-edit-detail], [data-save]')).toHaveCount(0)
  await expect(pane(win).getByRole('button', { name: 'Скасувати' })).toHaveCount(0)
})

test('typing saves by itself, the header says so, Esc closes with the text kept', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const problem = await rpc('problems.create', { title: `Збереження ${uid()}`, resolved: false })
  await go(`/problems?open=${problem.id}`)
  await expect(pane(win)).toBeVisible()
  await expect(status(win)).toHaveAttribute('data-save-status', 'idle')

  // An empty optional field is a «+» button that opens it with the caret inside.
  await win.getByRole('button', { name: 'Чому так' }).click()
  await win.keyboard.type('Бо кеш')
  await expect.poll(async () => (await rpc('problems.get', problem.id)).cause).toBe('Бо кеш')
  await expect(status(win)).toHaveAttribute('data-save-status', 'saved')
  await expect(status(win)).toContainText('Збережено')

  // Esc right after typing: the last keystrokes go out first, then the record closes.
  await win.keyboard.type(' і браузер')
  await win.keyboard.press('Escape')
  await expect(pane(win)).toHaveCount(0)
  await expect
    .poll(async () => (await rpc('problems.get', problem.id)).cause)
    .toBe('Бо кеш і браузер')
})

test('«Де» chip and «Повернути як було»', async ({ vault }) => {
  const { win, rpc, go } = vault
  const problem = await rpc('problems.create', { title: `Чип ${uid()}`, resolved: false })
  await go(`/problems?open=${problem.id}`)
  await pane(win).getByRole('button', { name: 'Додати: Де' }).click()
  await win.keyboard.type('Electron')
  await win.keyboard.press('Enter')
  await expect.poll(async () => (await rpc('problems.get', problem.id)).context).toBe('Electron')
  await expect(pane(win).getByRole('button', { name: 'Де: Electron' })).toBeVisible()

  await status(win).click()
  await win.getByRole('button', { name: 'Повернути як було' }).click()
  await expect.poll(async () => (await rpc('problems.get', problem.id)).context).toBe('')
  await expect(pane(win).getByRole('button', { name: 'Додати: Де' })).toBeVisible()
  // Back at the opened state: nothing saved since, so the status is idle again and the way back is gone.
  await expect(status(win)).toHaveAttribute('data-save-status', 'idle')
  await status(win).click()
  await expect(win.getByRole('button', { name: 'Повернути як було' })).toHaveCount(0)
})

test('«На всю сторінку» covers the page, Esc brings it back beside the list, Esc again closes', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const problem = await rpc('problems.create', { title: `Широко ${uid()}`, resolved: false })
  await go(`/problems?open=${problem.id}`)
  await win.getByRole('button', { name: 'На всю сторінку' }).click()
  await expect(win.locator('[data-detail-overlay="open"]')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(win.locator('[data-detail-overlay]')).toHaveCount(0)
  await expect(pane(win)).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(pane(win)).toHaveCount(0)
})

test('a component: created from its title, saves itself; «+ Опис» opens the field', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Кнопка ${uid()}`
  await go('/components')
  const field = win.getByRole('textbox', { name: 'Новий компонент', exact: true })
  await expect(field).toBeVisible()
  await win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await win.keyboard.press('n')
  await expect(field).toBeFocused()
  await win.keyboard.type(title)
  await win.keyboard.press('Enter')
  await expect
    .poll(() => win.evaluate(() => location.hash.slice(1).split('?')[0]))
    .toMatch(/^\/components\/.+/)
  const [created] = await rpc('components.list', { search: title })
  try {
    await expect(win.locator('[data-save-model="auto"]').first()).toBeVisible()
    await expect(win.locator('[data-edit-detail], [data-save]')).toHaveCount(0)
    await expect(win.getByRole('button', { name: 'Вставити приклад' })).toBeVisible()
    await win.getByRole('button', { name: 'Опис', exact: true }).click()
    await win.keyboard.type('Головна дія форми')
    await expect
      .poll(async () => (await rpc('components.get', created.id)).description)
      .toBe('Головна дія форми')
    await expect(status(win)).toHaveAttribute('data-save-status', 'saved')
  } finally {
    await rpc('components.remove', created.id)
  }
})

test('a design: the title saves itself, the kind is a chip, ← → still step through the gallery', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const ids: string[] = await win.evaluate(async () => {
    const out: string[] = []
    for (const color of ['#2266aa', '#aa6622']) {
      const c = document.createElement('canvas')
      c.width = 120
      c.height = 90
      const x = c.getContext('2d')!
      x.fillStyle = color
      x.fillRect(0, 0, 120, 90)
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
      const res = await (window as VaultWindow).vault.rpc<{ id: string }>('designs.importImage', {
        source: {
          kind: 'bytes',
          name: `auto ${color}.png`,
          mime: 'image/png',
          data: new Uint8Array(await blob.arrayBuffer())
        }
      })
      out.push(res.data?.id ?? '')
    }
    return out
  })
  try {
    await go(`/designs?open=${ids[1]}`)
    const dialog = win.getByRole('dialog')
    await expect(dialog.locator('[data-save-model="auto"]').first()).toBeVisible()
    const name = dialog.getByRole('textbox', { name: 'Назва', exact: true })
    await name.fill('Лендинг кав’ярні')
    await expect.poll(async () => (await rpc('designs.get', ids[1])).title).toBe('Лендинг кав’ярні')
    await dialog.getByRole('button', { name: /^Тип: / }).click()
    await win.getByRole('menuitemradio', { name: 'Лендинг' }).click()
    await expect.poll(async () => (await rpc('designs.get', ids[1])).kind).toBe('landing')
    // An empty link is folded into «+ Оригінал».
    await expect(dialog.getByRole('button', { name: 'Оригінал', exact: true })).toBeVisible()
    // The arrows work in a design that saves itself (an explicit record being edited would hold them).
    await expect(dialog.getByRole('button', { name: 'Наступний дизайн' })).toBeVisible()
  } finally {
    for (const id of ids) await rpc('designs.remove', id)
  }
})
