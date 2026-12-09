import type { Locator, Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * Keyboard focus never falls to <body> after an action (docs/design-system.md §17 «Фокус»): dialogs opened by state,
 * a record opened and closed beside its list (tiles and rows), navigation, a code field, the calendar's ← / →.
 */

const pane = (win: Page): Locator => win.locator('[data-detail-mode]').first()
const view = (win: Page, name: 'Плитки' | 'Список'): Locator => win.getByRole('radio', { name })
const blur = (win: Page): Promise<void> =>
  win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
/** The record whose row or tile holds focus (`data-row-key` of the virtual list). */
const focusedRow = (win: Page): Promise<string | null> =>
  win.evaluate(
    () => document.activeElement?.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null
  )

test('a dialog opened by state gives focus back to the button that opened it', async ({
  vault
}) => {
  const { win, go } = vault
  await go('/calendar')
  const exportButton = win.getByRole('button', { name: 'Експорт у .ics' })
  await exportButton.focus()
  await win.keyboard.press('Enter')
  await expect(win.getByRole('dialog')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(win.getByRole('dialog')).toHaveCount(0)
  await expect(exportButton).toBeFocused()
})

test.describe('a record opened beside its list', () => {
  test('tiles from the keyboard: Enter → the record’s name, Esc → back on its tile', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const title = `Клавіші ${uid()}`
    const idea = await rpc('ideas.create', { title })
    await go('/ideas')
    await view(win, 'Плитки').click()
    const tile = win.locator(`[data-row-key="${idea.id}"]`)
    const link = tile.locator('[data-card-link]')
    await link.focus()
    await win.keyboard.press('Enter')
    await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${idea.id}`)
    // Into the pane, on the name (not 39 Tabs through the list).
    await expect(pane(win).locator('[data-record-title]')).toBeFocused()

    await win.keyboard.press('Escape')
    await expect(win.locator('[data-idea-tile]').first()).toBeVisible()
    await expect(link).toBeFocused()
  })

  test('tiles by the pointer: focus waits on the record’s row, then on its tile again', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const title = `Мишею ${uid()}`
    const idea = await rpc('ideas.create', { title })
    await go('/ideas')
    await view(win, 'Плитки').click()
    const link = win.locator(`[data-row-key="${idea.id}"] [data-card-link]`)
    await link.click()
    await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${idea.id}`)
    await expect(win.locator('[data-idea-tile]')).toHaveCount(0)
    // The tile went with the swap: its row in the list took the focus.
    await expect.poll(() => focusedRow(win)).toBe(idea.id)
    await win.keyboard.press('Escape')
    await expect(win.locator('[data-idea-tile]').first()).toBeVisible()
    await expect(link).toBeFocused()
  })

  test('the list: Esc from inside the record puts focus on its row', async ({ vault }) => {
    const { win, rpc, go } = vault
    const idea = await rpc('ideas.create', { title: `Рядок ${uid()}` })
    await go('/ideas')
    await view(win, 'Список').click()
    await win.locator(`[data-row-key="${idea.id}"] button`).first().focus()
    await win.keyboard.press('Enter')
    await expect(pane(win).locator('[data-record-title]')).toBeFocused()
    // Esc from inside the pane: it leaves (inert) — focus must not fall to <body>.
    await win.keyboard.press('Escape')
    await expect.poll(() => win.evaluate(() => location.hash)).not.toContain('open=')
    await expect.poll(() => focusedRow(win)).toBe(idea.id)
  })

  test('the list: E with the focus on the row puts the cursor in the record’s name', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const idea = await rpc('ideas.create', { title: `Правка ${uid()}` })
    await go('/ideas')
    await view(win, 'Список').click()
    await win.locator(`[data-row-key="${idea.id}"] button`).first().click()
    await expect(pane(win)).toBeVisible()
    await expect.poll(() => focusedRow(win)).toBe(idea.id)
    await win.keyboard.press('e')
    await expect(pane(win)).toHaveAttribute('data-detail-mode', 'edit')
    await expect(pane(win).locator('[data-record-title]')).toBeFocused()
  })
})

test.describe('navigation lands on the new page’s heading', () => {
  test('G-keys, Alt+digit and Ctrl+K', async ({ vault }) => {
    const { win, go } = vault
    const heading = win.locator('main h1:not(.sr-only)')
    await go('/ideas')
    await blur(win)
    await win.keyboard.press('g')
    await win.keyboard.press('n')
    await expect.poll(() => win.evaluate(() => location.hash)).toContain('/notes')
    await expect(heading).toBeFocused()

    await blur(win)
    await win.keyboard.press('Alt+2')
    await expect.poll(() => win.evaluate(() => location.hash)).not.toContain('/notes')
    await expect(win.locator('main h1').first()).toBeFocused()

    await win.keyboard.press('Control+K')
    const palette = win.getByRole('dialog', { name: 'Пошук усюди' })
    await expect(palette).toBeVisible()
    await win.keyboard.type('Нотатки')
    await palette
      .getByRole('option', { name: /Нотатки/ })
      .first()
      .click()
    await expect.poll(() => win.evaluate(() => location.hash)).toContain('/notes')
    await expect(palette).toHaveCount(0)
    await expect(heading).toBeFocused()
  })
})

test('a code field: Tab indents, Esc hands Tab back, the next Esc leaves editing', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const snippet = await rpc('snippets.create', {
    title: `Код ${uid()}`,
    language: 'typescript',
    code: 'const a = 1'
  })
  await go(`/snippets?open=${snippet.id}`)
  await expect(pane(win)).toHaveAttribute('data-detail-mode', 'view')
  await pane(win).locator('[data-edit-detail]').click()
  await expect(pane(win)).toHaveAttribute('data-detail-mode', 'edit')
  const code = pane(win).locator('.cm-content')
  await code.click()
  await win.keyboard.press('End')
  await win.keyboard.press('Tab')
  // Tab indented: still in the field.
  await expect(code).toBeFocused()
  await expect.poll(async () => (await rpc('snippets.get', snippet.id)).code).toMatch(/^\s+const/)

  // First Esc: no question, Tab now leaves the field.
  await win.keyboard.press('Escape')
  await expect(win.getByRole('alertdialog')).toHaveCount(0)
  await expect(code).toBeFocused()
  await win.keyboard.press('Tab')
  await expect(code).not.toBeFocused()

  // Back in the field: Tab indents again; Esc, Esc leaves editing and asks about the change.
  await code.click()
  await win.keyboard.press('Escape')
  await win.keyboard.press('Escape')
  await expect(win.getByRole('alertdialog', { name: 'Зберегти зміни?' })).toBeVisible()
  await win.keyboard.press('Enter')
  await expect(pane(win)).toHaveAttribute('data-detail-mode', 'view')
})

test('calendar: ← / → on a focused day keeps focus on the same place of the next month', async ({
  vault
}) => {
  const { win, go } = vault
  await go('/calendar')
  const title = win.locator('main h1')
  const before = await title.textContent()
  const add = win.getByRole('button', { name: /^Нова подія / })
  // The 21st cell is always a day of the month on screen, never one of the next or the previous month's grid.
  await add.nth(20).focus()
  await win.keyboard.press('ArrowLeft')
  await expect(title).not.toHaveText(before ?? '')
  await expect(add.nth(20)).toBeFocused()
  await win.keyboard.press('ArrowRight')
  await expect(title).toHaveText(before ?? '')
  await expect(add.nth(20)).toBeFocused()
})

test('a control focused from the keyboard is brought whole into its scroll box', async ({
  vault
}) => {
  const { win, go } = vault
  await go('/ideas')
  // A sideways scroller whose last button is half under its edge, as the last column of a board.
  await win.evaluate(() => {
    const box = document.createElement('div')
    box.id = 'focus-probe'
    box.style.cssText =
      'position:fixed;left:40px;top:120px;width:200px;overflow-x:auto;display:flex;gap:8px;z-index:99'
    box.innerHTML =
      '<button id="probe-a" style="flex:0 0 150px">A</button><button id="probe-b" style="flex:0 0 150px">B</button>'
    document.body.append(box)
  })
  try {
    await win.locator('#probe-a').focus()
    await win.keyboard.press('Tab')
    await expect(win.locator('#probe-b')).toBeFocused()
    await expect
      .poll(() =>
        win.evaluate(() => {
          const box = document.getElementById('focus-probe')!.getBoundingClientRect()
          const b = document.getElementById('probe-b')!.getBoundingClientRect()
          return b.right <= box.right + 0.5 && b.left >= box.left - 0.5
        })
      )
      .toBe(true)
  } finally {
    await win.evaluate(() => document.getElementById('focus-probe')?.remove())
  }
})
