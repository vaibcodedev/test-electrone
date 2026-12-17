import type { Locator, Page } from '@playwright/test'
import { expect, test, uid, type Vault, type VaultWindow } from './fixtures'

/**
 * The record menu (components/common/record-menu): one declaration per kind of record, two ways to open it — a right
 * click on the record and its «⋯». Same items both ways, keyboard (Shift+F10, Enter on «⋯»), submenus with
 * the current value checked, «У кошик» with «Скасувати» and focus moving to the next row.
 */

const menu = (win: Page): Locator => win.locator('[data-record-menu-content]')
const item = (win: Page, label: string): Locator =>
  win
    .getByRole('menuitem', { name: label, exact: true })
    .or(win.getByRole('menuitemcheckbox', { name: label, exact: true }))
const area = (win: Page, title: string): Locator =>
  win.locator('[data-record-menu]').filter({ hasText: title })
const readClipboard = (vault: Vault): Promise<string> =>
  vault.app.evaluate(({ clipboard }) => clipboard.readText())

async function labels(win: Page): Promise<string[]> {
  const rows = menu(win).locator(':scope > [role="menuitem"], :scope > [role="separator"]')
  const all = await rows.evaluateAll((els) =>
    els.map((e) => (e.getAttribute('role') === 'separator' ? '—' : (e.textContent ?? '').trim()))
  )
  // «Мітки» shows only when the base has tags at all (other tests of the worker create some).
  return all.filter((l) => l !== 'Мітки')
}

test('ideas: right click and «⋯» give the same menu; status submenu, keyboard, copy link', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Меню ідеї ${uid()}`
  const idea = await rpc('ideas.create', { title })
  await go('/ideas')
  // The row of the list: its «⋯» shows on hover (a tile keeps it visible). The view lives in the worker's store.
  await win.getByRole('radio', { name: 'Список' }).click()
  const row = area(win, title)
  await expect(row).toBeVisible()

  // Right click: the menu hangs from the pointer, in the fixed order of groups.
  const box = (await row.boundingBox())!
  await win.mouse.click(box.x + 40, box.y + 20, { button: 'right' })
  await expect(menu(win)).toBeVisible()
  const viaRightClick = await labels(win)
  expect(viaRightClick).toEqual([
    'Відкрити',
    'Перетворити на дошку',
    '—',
    'Статус',
    'Важливість',
    '—',
    'Закріпити',
    'В обране',
    'Копіювати посилання',
    '—',
    'У кошик'
  ])
  const menuBox = (await menu(win).boundingBox())!
  expect(Math.abs(menuBox.x - (box.x + 40))).toBeLessThan(12)

  // The status submenu marks the current one; the pointer going diagonally to a lower item keeps it open.
  const statusRow = item(win, 'Статус')
  await statusRow.hover()
  const sub = win.getByRole('menu', { name: 'Статус' })
  await expect(sub).toBeVisible()
  await expect(win.getByRole('menuitemcheckbox', { name: 'Вхідні' })).toHaveAttribute(
    'aria-checked',
    'true'
  )
  const from = (await statusRow.boundingBox())!
  const target = (await win.getByRole('menuitemcheckbox', { name: 'Зроблено' }).boundingBox())!
  await win.mouse.move(from.x + from.width - 12, from.y + from.height / 2)
  // Across the «Важливість» row on the way: Radix's pointer grace keeps the submenu.
  await win.mouse.move(target.x + 20, target.y + target.height / 2, { steps: 8 })
  await expect(sub).toBeVisible()
  await win.getByRole('menuitemcheckbox', { name: 'Зроблено' }).click()
  await expect(menu(win)).toHaveCount(0)
  await expect.poll(async () => (await rpc('ideas.get', idea.id)).status).toBe('done')
  // The list shows it (the status chips above may change their row meanwhile and move the list).
  await expect(row.getByText('Зроблено', { exact: true })).toBeVisible()
  await win.waitForTimeout(300)

  // «⋯»: hidden until the row is hovered or focused, named after the record, the same items.
  const more = row.getByRole('button', { name: `Дії: ${title}` })
  // Focus went back to the row after the choice: shown for the keyboard. Off the row, it hides.
  await expect(more).toHaveCSS('opacity', '1')
  await win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await win.mouse.move(1, 1)
  await expect(more).toHaveCSS('opacity', '0')
  await row.hover()
  await expect(more).toHaveCSS('opacity', '1')
  await more.click()
  await expect(menu(win)).toBeVisible()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  expect(await labels(win)).toEqual(viaRightClick)
  // Esc: closed, focus back on «⋯».
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)
  await expect(more).toBeFocused()
  await expect(more).toHaveAttribute('aria-expanded', 'false')

  // «Копіювати посилання»: the vault: Markdown link any Markdown field turns into a record link.
  await more.click()
  await item(win, 'Копіювати посилання').click()
  await expect.poll(() => readClipboard(vault)).toBe(`[${title}](vault:idea/${idea.id})`)

  // From the keyboard: Shift+F10 on the focused row, the first item has focus, Enter opens the idea.
  await row.getByRole('button').first().focus()
  await win.keyboard.press('Shift+F10')
  await expect(menu(win)).toBeVisible()
  await expect(item(win, 'Відкрити')).toBeFocused()
  await win.keyboard.press('Enter')
  await expect(menu(win)).toHaveCount(0)
  await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${idea.id}`)
})

test('ideas: «У кошик» from the menu fades the row, offers «Скасувати» and moves focus to the next row', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const tag = uid()
  // Newest first: «B» is listed above «A».
  const a = await rpc('ideas.create', { title: `Кошик A ${tag}` })
  const b = await rpc('ideas.create', { title: `Кошик B ${tag}` })
  await go('/ideas')
  // Tiles: «A» stands beside «B» in the same grid row, and takes the focus as the row below would in the list.
  await win.getByRole('radio', { name: 'Плитки' }).click()
  const rowB = area(win, `Кошик B ${tag}`)
  const rowA = area(win, `Кошик A ${tag}`)
  await expect(rowB).toBeVisible()

  await rowB.hover()
  await rowB.getByRole('button', { name: `Дії: Кошик B ${tag}` }).click()
  await item(win, 'У кошик').click()
  await expect(rowB).toHaveCount(0)
  await expect(win.getByText('Ідею переміщено в кошик')).toBeVisible()
  // The row after it takes focus (nothing was clicked meanwhile).
  await expect(rowA.getByRole('button').first()).toBeFocused()
  expect(await rpc('ideas.get', b.id)).toBeNull()

  // This toast's own button: one left from the previous test may still be on screen with the same name.
  await win
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'Ідею переміщено в кошик' })
    .getByRole('button', { name: 'Скасувати' })
    .click()
  await expect(rowB).toBeVisible()
  expect((await rpc('ideas.get', b.id))?.id).toBe(b.id)
  expect((await rpc('ideas.get', a.id))?.id).toBe(a.id)
})

test('ideas: pins and tags from the menu; a pinned idea offers «Відкріпити»', async ({ vault }) => {
  const { win, rpc, go } = vault
  const title = `Закріп ${uid()}`
  const tagName = `мітка-${uid()}`
  const tag = await rpc('tags.create', { name: tagName, color: '#4f7cff' })
  const idea = await rpc('ideas.create', { title })
  await go('/ideas')
  const row = area(win, title)
  await row.click({ button: 'right' })
  await item(win, 'Закріпити').click()
  await expect
    .poll(async () => (await rpc('pins.state', { type: 'idea', id: idea.id })).pin)
    .toBe(true)

  await row.click({ button: 'right' })
  await expect(item(win, 'Відкріпити')).toBeVisible()
  await item(win, 'Мітки').hover()
  await win.getByRole('menuitemcheckbox', { name: tagName }).click()
  await expect
    .poll(async () => (await rpc('ideas.get', idea.id)).tags.map((t: { id: string }) => t.id))
    .toEqual([tag.id])
  // The menu reads the record as the list shows it: reopen once the row has the chip, not just the base.
  await expect(row).toContainText(tagName)
  await row.click({ button: 'right' })
  await item(win, 'Мітки').hover()
  await expect(win.getByRole('menuitemcheckbox', { name: tagName })).toHaveAttribute(
    'aria-checked',
    'true'
  )
  await win.keyboard.press('Escape')
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)
})

test('snippets: «Копіювати код» from the card menu copies and counts the copy', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Сніпет меню ${uid()}`
  const code = `const x = '${uid()}'`
  const s = await rpc('snippets.create', { title, language: 'typescript', code })
  await go('/snippets')
  const card = area(win, title)
  await expect(card).toBeVisible()
  await card.hover()
  await card.getByRole('button', { name: `Дії: ${title}` }).click()
  expect(await labels(win)).toEqual([
    'Відкрити',
    'Копіювати код',
    '—',
    'Мова',
    '—',
    'Закріпити',
    'В обране',
    'Копіювати посилання',
    '—',
    'У кошик'
  ])
  await item(win, 'Копіювати код').click()
  await expect.poll(() => readClipboard(vault)).toBe(code)
  await expect.poll(async () => (await rpc('snippets.get', s.id)).copyCount).toBe(1)
})

test('kanban: the card menu moves it and toggles nothing it shouldn’t; «⋯» doesn’t start a drag', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const board = await rpc('boards.create', { title: `Меню дошки ${uid()}` })
  const details = await rpc('boards.details', board.id)
  const [first, second] = details.columns
  const title = `Картка ${uid()}`
  const card = await rpc('cards.create', { boardId: board.id, columnId: first.id, title })
  await go(`/boards/${board.id}`)
  const tile = area(win, title)
  await tile.hover()
  await tile.getByRole('button', { name: `Дії: ${title}` }).click()
  await item(win, 'Пріоритет').hover()
  await win.getByRole('menuitemcheckbox', { name: 'Високий' }).click()
  await expect.poll(async () => (await rpc('cards.get', card.id))?.priority).toBe('high')
  await tile.click({ button: 'right' })
  await item(win, 'Перемістити в').hover()
  await expect(win.getByRole('menuitemcheckbox', { name: first.title })).toHaveAttribute(
    'aria-checked',
    'true'
  )
  await win.getByRole('menuitemcheckbox', { name: second.title }).click()
  await expect.poll(async () => (await rpc('cards.get', card.id))?.columnId).toBe(second.id)
})

test('problems: «Вирішено» is an on/off item with ✓; entity rows: «Зняти цю мітку» with «Скасувати»', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Помилка ${uid()}`
  const problem = await rpc('problems.create', { title, resolved: false })
  await go('/problems')
  const row = area(win, title)
  await row.click({ button: 'right' })
  const resolved = win.getByRole('menuitemcheckbox', { name: 'Вирішено' })
  await expect(resolved).toHaveAttribute('aria-checked', 'false')
  await resolved.click()
  await expect.poll(async () => (await rpc('problems.get', problem.id))?.resolved).toBe(true)

  const tag = await rpc('tags.create', { name: `зняти-${uid()}`, color: '#4f7cff' })
  await rpc('problems.update', { id: problem.id, patch: { tagIds: [tag.id] } })
  await go(`/tags?tag=${tag.id}`)
  const entity = area(win, title)
  await entity.click({ button: 'right' })
  await item(win, 'Зняти цю мітку').click()
  await expect.poll(async () => (await rpc('problems.get', problem.id))?.tags.length).toBe(0)
  await win
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'Мітку знято' })
    .getByRole('button', { name: 'Скасувати' })
    .click()
  await expect
    .poll(async () =>
      (await rpc('problems.get', problem.id))?.tags.map((t: { id: string }) => t.id)
    )
    .toEqual([tag.id])
})

// The menu opened at the same instant as a save: once the list has the new state, so does the open menu — its
// name, its ✓ and what its action does (it used to keep the record as the row showed it on the right click).
test('an open menu follows a save that lands meanwhile: name, ✓ and the action', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Свіже ${uid()}`
  const problem = await rpc('problems.create', { title, resolved: false })
  await go('/problems')
  const row = area(win, title)
  await row.click({ button: 'right' })
  const resolved = win.getByRole('menuitemcheckbox', { name: 'Вирішено' })
  await expect(resolved).toHaveAttribute('aria-checked', 'false')

  // Saved elsewhere while the menu is open (a sheet's autosave, another window): every list refetches.
  const renamed = `${title} нове`
  await rpc('problems.update', { id: problem.id, patch: { title: renamed, resolved: true } })
  await expect(row).toContainText(renamed)
  await expect(menu(win)).toHaveAttribute('aria-label', `Дії: ${renamed}`)
  await expect(resolved).toHaveAttribute('aria-checked', 'true')
  // The action acts on the state shown: «Вирішено» is turned off, not set again.
  await resolved.click()
  await expect(menu(win)).toHaveCount(0)
  await expect.poll(async () => (await rpc('problems.get', problem.id))?.resolved).toBe(false)
})

test('trash: «Видалити назавжди…» asks first; dev project: «Копіювати шлях»', async ({ vault }) => {
  const { win, rpc, go } = vault
  const title = `Сміття ${uid()}`
  const note = await rpc('notes.create', { title })
  await rpc('notes.remove', note.id)
  await go('/trash')
  const row = area(win, title)
  await row.click({ button: 'right' })
  await item(win, 'Видалити назавжди…').click()
  const ask = win.getByRole('alertdialog', { name: 'Видалити назавжди?' })
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Видалити назавжди' }).click()
  await expect(row).toHaveCount(0)
  // No pointer-events left on <body> by the menu + dialog pair.
  await expect
    .poll(() => win.evaluate(() => getComputedStyle(document.body).pointerEvents))
    .not.toBe('none')

  const projects = await rpc('devProjects.list')
  await go('/dev')
  const card = area(win, projects[0].name)
  await card.click({ button: 'right', position: { x: 200, y: 60 } })
  await item(win, 'Копіювати шлях').click()
  await expect.poll(() => readClipboard(vault)).toBe(projects[0].path)

  // The path keeps its tooltip above the card's stretched link, and a click on it still opens the project.
  const path = card.locator('[data-slot="record-card-description"] [title]')
  await expect(path).toHaveAttribute('title', projects[0].path)
  await path.click()
  await expect(win.getByRole('dialog')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(win.getByRole('dialog')).toBeHidden()
})

test('gallery: «Копіювати зображення» puts a PNG on the clipboard', async ({ vault }) => {
  const { win, go } = vault
  await go('/designs')
  // The seeded icon is the oldest design: in a worker that already holds many, the virtual grid has not mounted it.
  await win.locator('[data-page-search]').fill('Иконка Vault')
  const tile = area(win, 'Иконка Vault')
  await tile.click({ button: 'right' })
  await item(win, 'Копіювати зображення').click()
  await expect(win.getByText('Зображення скопійовано')).toBeVisible()
  const formats = await vault.app.evaluate(async ({ clipboard }) =>
    (await clipboard.read()).flatMap((i) => i.types)
  )
  expect(formats).toContain('image/png')
})

test('inside a card sheet: menu clicks keep the sheet (view, edit, a confirm on top)', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const board = await rpc('boards.create', { title: `Шторка ${uid()}` })
  const details = await rpc('boards.details', board.id)
  const card = await rpc('cards.create', {
    boardId: board.id,
    columnId: details.columns[0].id,
    title: `Картка ${uid()}`
  })
  const linked = await rpc('ideas.create', { title: `Пов’язана ${uid()}` })
  await rpc('links.create', { fromType: 'card', fromId: card.id, toType: 'idea', toId: linked.id })
  await win.evaluate(async (id) => {
    const r = await (window as VaultWindow).vault.rpc<{ id: string; title: string }>('files.add', {
      ref: { type: 'card', id },
      source: {
        kind: 'bytes',
        name: 'нотатки.txt',
        mime: 'text/plain',
        data: new TextEncoder().encode('текст')
      }
    })
    if (!r.ok) throw new Error(r.error)
  }, card.id)
  await go(`/boards/${board.id}?card=${card.id}`)
  const sheet = win.getByRole('dialog').filter({ has: win.locator('[data-detail-mode]') })
  await expect(sheet).toBeVisible()
  const linkRow = sheet.locator('[data-record-menu]').filter({ hasText: linked.title })

  // Reading: «Закріпити» from the link row's menu pins the linked idea, the sheet stays.
  await linkRow.click({ button: 'right' })
  await item(win, 'Закріпити').click()
  await expect
    .poll(async () => (await rpc('pins.state', { type: 'idea', id: linked.id })).pin)
    .toBe(true)
  await expect(sheet).toBeVisible()

  // Editing: a menu click doesn't count as leaving the sheet (no «Зберегти зміни?»).
  await sheet.locator('[data-edit-detail]').click()
  const mode = sheet.locator('[data-detail-mode]').first()
  await expect(mode).toHaveAttribute('data-detail-mode', 'edit')
  await linkRow.click({ button: 'right' })
  await item(win, 'Копіювати посилання').click()
  await expect.poll(() => readClipboard(vault)).toBe(`[${linked.title}](vault:idea/${linked.id})`)
  await expect(sheet).toBeVisible()
  await expect(mode).toHaveAttribute('data-detail-mode', 'edit')
  await expect(win.getByRole('alertdialog')).toHaveCount(0)

  // A confirm over the sheet: one question, «Скасувати» leaves the sheet as it was.
  const fileRow = sheet.locator('[data-record-menu]').filter({ hasText: 'нотатки.txt' })
  await fileRow.click({ button: 'right' })
  await item(win, 'Видалити файл…').click()
  const ask = win.getByRole('alertdialog')
  await expect(ask).toHaveCount(1)
  await ask.getByRole('button', { name: 'Скасувати' }).click()
  await expect(ask).toHaveCount(0)
  await expect(sheet).toBeVisible()
  await expect(mode).toHaveAttribute('data-detail-mode', 'edit')
  expect(await rpc('files.list', { type: 'card', id: card.id })).toHaveLength(1)
})

test('calendar: a chip’s menu inside «ще N» keeps the popover', async ({ vault }) => {
  const { win, rpc, go } = vault
  const token = uid()
  const day = new Date()
  day.setHours(8, 0, 0, 0)
  for (let i = 0; i < 9; i++)
    await rpc('events.create', {
      title: `Подія ${token} ${i}`,
      startAt: day.getTime() + i * 3_600_000
    })
  await go('/calendar')
  const more = win.getByRole('button', { name: /^ще \d+$/ }).first()
  await more.click()
  const popover = win.locator('[data-slot="popover-content"]')
  await expect(popover).toBeVisible()
  const chip = popover.getByRole('button', { name: new RegExp(`Подія ${token} 8`) })
  await chip.click({ button: 'right' })
  await expect(menu(win)).toBeVisible()
  await expect(popover).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)
  await expect(popover).toBeVisible()
  await chip.click({ button: 'right' })
  await item(win, 'Відкрити').click()
  await expect.poll(() => win.evaluate(() => location.hash)).toContain('open=')
})

test('vacancies: «Співбесіда» from the menu offers to plan it, as the editor and the board do', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Вакансія ${uid()}`
  const a = await rpc('jobs.create', { title })
  await go('/jobs/applications')
  await win.getByLabel('Список', { exact: true }).click()
  try {
    const row = area(win, title)
    await row.click({ button: 'right' })
    await item(win, 'Статус').hover()
    await win.getByRole('menuitemcheckbox', { name: 'Співбесіда' }).click()
    const plan = win.getByRole('dialog', { name: 'Запланувати співбесіду' })
    await expect(plan).toBeVisible()
    await plan.getByRole('button', { name: 'Пізніше' }).click()
    await expect(plan).toHaveCount(0)
    await expect.poll(async () => (await rpc('jobs.get', a.id))?.status).toBe('interview')
  } finally {
    // The view is remembered for the whole run: the next tests expect the board.
    await win.getByLabel('Канбан', { exact: true }).click()
  }
})

test('only one submenu is open: moving to a sibling row or a plain row closes the other', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Підменю ${uid()}`
  await rpc('ideas.create', { title })
  await go('/ideas')
  const box = (await area(win, title).boundingBox())!
  await win.mouse.click(box.x + 40, box.y + 20, { button: 'right' })
  await expect(menu(win)).toBeVisible()
  const submenus = win.locator('[data-slot="dropdown-menu-sub-content"][data-state="open"]')
  // The menu is still zooming in when it appears: a pointer that moved once can end up beside the row. A person's
  // pointer keeps moving, so the test moves it again until the submenu is there.
  const openByPointer = async (label: string): Promise<void> => {
    await expect(async () => {
      await item(win, label).hover({ position: { x: 30, y: 12 } })
      await item(win, label).hover({ position: { x: 20, y: 10 } })
      await expect(submenus).toHaveCount(1, { timeout: 1000 })
    }).toPass()
  }

  await openByPointer('Статус')
  await item(win, 'Важливість').hover()
  // The pointer may cross the first submenu's grace area: a second move settles it on the row.
  await item(win, 'Важливість').hover({ position: { x: 20, y: 10 } })
  await expect(item(win, 'Важливість')).toHaveAttribute('aria-expanded', 'true')
  await expect(submenus).toHaveCount(1)
  await expect(item(win, 'Статус')).toHaveAttribute('aria-expanded', 'false')

  await item(win, 'Закріпити').hover()
  await item(win, 'Закріпити').hover({ position: { x: 20, y: 10 } })
  await expect(submenus).toHaveCount(0)
  await expect(menu(win)).toBeVisible()

  // The keyboard too: → opens, ← closes, and the next one opens alone. Focus moves a frame after a key, so each
  // step waits for it. The pointer is parked away: resting on a row it would take the focus back.
  await win.mouse.move(1, 1)
  const focusInSubmenu = (): Promise<boolean> =>
    win.evaluate(() => !!document.activeElement?.closest('[data-slot="dropdown-menu-sub-content"]'))
  await item(win, 'Статус').focus()
  await expect(item(win, 'Статус')).toBeFocused()
  await win.keyboard.press('ArrowRight')
  await expect(submenus).toHaveCount(1)
  await expect.poll(focusInSubmenu).toBe(true)
  await win.keyboard.press('ArrowLeft')
  await expect(item(win, 'Статус')).toBeFocused()
  await expect(submenus).toHaveCount(0)
  await win.keyboard.press('ArrowDown')
  await expect(item(win, 'Важливість')).toBeFocused()
  await win.keyboard.press('ArrowRight')
  await expect(submenus).toHaveCount(1)
  await expect.poll(focusInSubmenu).toBe(true)
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)

  // A click away closes the whole menu, an open submenu included.
  await win.mouse.click(box.x + 40, box.y + 20, { button: 'right' })
  await openByPointer('Статус')
  await win.mouse.click(box.x + box.width - 60, box.y + box.height + 220)
  await expect(menu(win)).toHaveCount(0)
  await expect(submenus).toHaveCount(0)
})

test('pipeline kanbans: proposals and vacancies have «⋯» and the right click', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const job = `Відгук дошки ${uid()}`
  const platform = (await rpc('platforms.list'))[0]
  const proposal = await rpc('proposals.create', { platformId: platform.id, jobTitle: job })
  await go(`/freelance/p/${platform.id}?tab=proposals`)
  const tile = area(win, job)
  await tile.hover()
  await tile.getByRole('button', { name: `Дії: ${job}` }).click()
  await item(win, 'Статус').hover()
  await win.getByRole('menuitemcheckbox', { name: 'Надіслано', exact: true }).click()
  await expect.poll(async () => (await rpc('proposals.get', proposal.id))?.status).toBe('sent')

  const title = `Вакансія дошки ${uid()}`
  await rpc('jobs.create', { title })
  await go('/jobs/applications')
  const card = area(win, title)
  await card.click({ button: 'right' })
  await expect(item(win, 'Відкрити')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)
  await expect(card.getByRole('button', { name: `Дії: ${title}` })).toHaveCount(1)
})

test('goals: right click and «⋯» give one menu; pause moves the card to «На паузі», «Змінити» is the page’s dialog', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Ціль меню ${uid()}`
  const goal = await rpc('goals.create', { title, metric: 'proposals', period: 'week', target: 7 })
  await go('/freelance/goals')
  const card = area(win, title)
  await card.click({ button: 'right' })
  expect(await labels(win)).toEqual(['Змінити', '—', 'Призупинити', '—', 'Видалити…'])
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)

  await card.getByRole('button', { name: `Дії: ${title}` }).click()
  await item(win, 'Змінити').click()
  const dialog = win.getByRole('dialog')
  await expect(dialog.getByLabel('Назва (необов’язково)')).toHaveValue(title)
  await win.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  await card.getByRole('button', { name: `Дії: ${title}` }).click()
  await item(win, 'Призупинити').click()
  await expect
    .poll(async () => (await rpc('goals.list')).find((g) => g.id === goal.id)?.active)
    .toBe(false)
  // The paused row has the same menu.
  await area(win, title).click({ button: 'right' })
  await expect(item(win, 'Продовжити')).toBeVisible()
  await item(win, 'Видалити…').click()
  await win.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click()
  await expect.poll(async () => (await rpc('goals.list')).some((g) => g.id === goal.id)).toBe(false)
})

test('client menu «Новий проєкт», then a payment row’s menu on the project', async ({ vault }) => {
  const { win, rpc, go } = vault
  const name = `Клієнт меню ${uid()}`
  const client = await rpc('clients.create', { name })
  await go('/clients')
  await area(win, name).click({ button: 'right' })
  await item(win, 'Новий проєкт').click()
  const dialog = win.getByRole('dialog', { name: 'Новий проєкт' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(name)
  // The flag leaves the address: going back or reloading doesn't open the form again.
  await expect.poll(() => win.evaluate(() => location.hash)).toBe(`#/clients/${client.id}`)
  await win.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  const project = await rpc('projects.create', {
    title: `Проєкт меню ${uid()}`,
    clientId: client.id,
    billing: 'fixed',
    fixedPrice: 500
  })
  const note = `Етап ${uid()}`
  await rpc('payments.create', { projectId: project.id, amount: 100, note })
  await go(`/projects/${project.id}`)
  const row = area(win, note)
  await row.click({ button: 'right' })
  expect(await labels(win)).toEqual(['Змінити', '—', 'Статус', '—', 'Видалити…'])
  // «Змінити» from reading: the record goes to editing with the row's form open.
  await item(win, 'Змінити').click()
  await expect(win.locator('[data-detail-mode]').first()).toHaveAttribute(
    'data-detail-mode',
    'edit'
  )
  await expect(win.getByRole('button', { name: 'Зберегти', exact: true }).first()).toBeVisible()
  await expect(win.getByPlaceholder('Напр.: Передоплата 50%')).toHaveValue(note)
})

test('home rows and Ctrl+K results have the record menu', async ({ vault }) => {
  const { win, rpc, go } = vault
  const title = `Ідея головної ${uid()}`
  const idea = await rpc('ideas.create', { title })
  await go('/')
  const chip = win.locator('button[data-record-menu]').filter({ hasText: title })
  await chip.click({ button: 'right' })
  await expect(item(win, 'Перетворити на дошку')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)

  await win.keyboard.press('Control+k')
  const palette = win.getByRole('dialog', { name: 'Пошук усюди' })
  await palette.getByRole('combobox').fill(title)
  const hit = palette.getByRole('option').filter({ hasText: title }).first()
  await hit.click({ button: 'right' })
  await expect(menu(win)).toBeVisible()
  // The menu is part of the palette's layer: using it doesn't close the palette.
  await item(win, 'Копіювати посилання').click()
  await expect.poll(() => readClipboard(vault)).toBe(`[${title}](vault:idea/${idea.id})`)
  await expect(palette).toBeVisible()
  await hit.click({ button: 'right' })
  await item(win, 'Відкрити').click()
  await expect(palette).toHaveCount(0)
  await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${idea.id}`)
})

test('a goal on the freelance overview has the goals page’s menu; its name leads there', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Ціль огляду ${uid()}`
  const goal = await rpc('goals.create', { title, metric: 'proposals', period: 'week', target: 3 })
  try {
    await go('/freelance')
    const card = area(win, title)
    await card.click({ button: 'right' })
    expect(await labels(win)).toEqual(['Змінити', '—', 'Призупинити', '—', 'Видалити…'])
    await win.keyboard.press('Escape')
    await expect(menu(win)).toHaveCount(0)
    await card.getByRole('button', { name: `Дії: ${title}` }).click()
    await item(win, 'Змінити').click()
    const dialog = win.getByRole('dialog')
    await expect(dialog.getByLabel('Назва (необов’язково)')).toHaveValue(title)
    await win.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await card.getByRole('link', { name: title }).click()
    await expect.poll(() => win.evaluate(() => location.hash)).toBe('#/freelance/goals')
  } finally {
    await rpc('goals.remove', goal.id)
  }
})

test('a resume version: right click and «⋯»; deleting asks first', async ({ vault }) => {
  const { win, rpc, go } = vault
  const title = `Резюме меню ${uid()}`
  const resume = await rpc('jobs.createResume', { input: { title } })
  await go('/jobs/resumes')
  const card = area(win, title)
  await card.click({ button: 'right' })
  expect(await labels(win)).toContain('Видалити версію…')
  await win.keyboard.press('Escape')
  await expect(menu(win)).toHaveCount(0)
  await expect(card.getByRole('button', { name: 'Видалити версію' })).toHaveCount(0)
  await card.getByRole('button', { name: `Дії: ${title}` }).click()
  await item(win, 'Видалити версію…').click()
  await win.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click()
  await expect
    .poll(async () => (await rpc('jobs.resumes')).some((r) => r.id === resume.id))
    .toBe(false)
})
