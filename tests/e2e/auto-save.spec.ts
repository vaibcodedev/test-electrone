import type { Locator, Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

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
