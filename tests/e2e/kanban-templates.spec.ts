import { expect, test, uid } from './fixtures'

/** Kanban: card templates of a board and the WIP limit of a column. */

test('a template is made in «Шаблони карток» and fills a new card', async ({ vault }) => {
  const { win, rpc, go } = vault
  const tag = uid()
  const board = await rpc('boards.create', { title: `Шаблони ${tag}` })
  const { columns } = await rpc('boards.details', board.id)
  await go(`/boards/${board.id}`)

  // No templates yet: the picker under a column says so and offers to make one.
  const backlog = win.locator(`[data-column="${columns[0].title}"]`)
  await backlog.getByRole('button', { name: 'Нова картка з шаблону' }).click()
  await expect(win.getByText('Шаблонів ще немає', { exact: false })).toBeVisible()
  await win.getByRole('menuitem', { name: 'Створити шаблон' }).click()

  const form = win.getByRole('dialog', { name: 'Новий шаблон картки' })
  await form.getByLabel('Назва').fill(`Баг ${tag}`)
  await form.getByLabel('Підзавдання').fill('Відтворити\n\nВиправити')
  await form.getByRole('button', { name: 'Створити шаблон' }).click()
  await expect(form).toHaveCount(0)

  await backlog.getByRole('button', { name: 'Нова картка з шаблону' }).click()
  await win.getByRole('menuitem', { name: new RegExp(`Баг ${tag}`) }).click()
  await expect(win.getByText('Картку створено з шаблону')).toBeVisible()
  await expect(backlog.getByText(`Баг ${tag}`)).toBeVisible()
  const card = (await rpc('boards.details', board.id)).cards[0]
  expect(card).toMatchObject({ columnId: columns[0].id, checklistTotal: 2, checklistDone: 0 })

  // The list in the board menu: edit and delete.
  await win.getByRole('button', { name: 'Меню дошки' }).click()
  await win.getByRole('menuitem', { name: 'Шаблони карток' }).click()
  const list = win.getByRole('dialog', { name: 'Шаблони карток' })
  await expect(list.getByText('2 підзавдання')).toBeVisible()
  await list.getByRole('button', { name: `Видалити шаблон «Баг ${tag}»` }).click()
  await win.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click()
  await expect(list.getByText('Шаблонів ще немає')).toBeVisible()
  await list.getByRole('button', { name: 'Готово' }).click()
  await expect(list).toHaveCount(0)
  await rpc('boards.remove', board.id)
})

test('«Зберегти як шаблон» from a card menu', async ({ vault }) => {
  const { win, rpc, go } = vault
  const tag = uid()
  const board = await rpc('boards.create', { title: `Із картки ${tag}` })
  const { columns } = await rpc('boards.details', board.id)
  const card = await rpc('cards.create', {
    boardId: board.id,
    columnId: columns[1].id,
    title: `Реліз ${tag}`,
    priority: 'high'
  })
  await rpc('cards.addCheck', { cardId: card.id, text: 'Тег' })
  await go(`/boards/${board.id}`)
  await win.getByText(`Реліз ${tag}`).click({ button: 'right' })
  await win.getByRole('menuitem', { name: 'Зберегти як шаблон' }).click()
  await expect(win.getByText('Картку збережено як шаблон')).toBeVisible()
  const { board: saved } = await rpc('boards.details', board.id)
  expect(saved.cardTemplates).toMatchObject([
    { title: `Реліз ${tag}`, priority: 'high', checklist: ['Тег'] }
  ])
  await rpc('boards.remove', board.id)
})

test('WIP limit: «N / M», the column lights up over it, clear', async ({ vault }) => {
  const { win, rpc, go } = vault
  const tag = uid()
  const board = await rpc('boards.create', { title: `Ліміт ${tag}` })
  const { columns } = await rpc('boards.details', board.id)
  const work = columns[1]
  for (const n of [1, 2]) {
    await rpc('cards.create', { boardId: board.id, columnId: work.id, title: `К${n} ${tag}` })
  }
  await go(`/boards/${board.id}`)
  const column = win.locator(`[data-column="${work.title}"]`)

  await column.getByRole('button', { name: 'Меню колонки' }).click()
  await win.getByRole('menuitem', { name: 'Ліміт карток…' }).click()
  const dialog = win.getByRole('dialog', { name: `Ліміт карток у «${work.title}»` })
  const field = dialog.getByLabel('Скільки карток')
  // Letters and a fraction never get in: a whole number only.
  await field.pressSequentially('2a,5')
  await expect(field).toHaveValue('25')
  await field.fill('2')
  await dialog.getByRole('button', { name: 'Зберегти' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(column).toContainText('2 / 2')
  await expect(column).not.toHaveAttribute('data-wip-over')

  // A third card goes in — the column is outlined, the counter says why.
  await rpc('cards.create', { boardId: board.id, columnId: work.id, title: `К3 ${tag}` })
  await win.reload()
  await expect(column).toHaveAttribute('data-wip-over', 'true')
  const badge = column.locator('[data-wip-exceeded]')
  await expect(badge).toContainText('3 / 2')
  await badge.hover()
  await expect(win.getByRole('tooltip')).toContainText('Ліміт перевищено: 3 з 2')

  // «Готово» has no limit control.
  const done = columns.find((c: { isDone: boolean }) => c.isDone)
  await win.mouse.move(0, 0)
  await win
    .locator(`[data-column="${done.title}"]`)
    .getByRole('button', { name: 'Меню колонки' })
    .click()
  await expect(win.getByRole('menuitem', { name: 'Перейменувати' })).toBeVisible()
  await expect(win.getByRole('menuitem', { name: 'Ліміт карток…' })).toHaveCount(0)
  await win.keyboard.press('Escape')

  await column.getByRole('button', { name: 'Меню колонки' }).click()
  await win.getByRole('menuitem', { name: 'Прибрати ліміт' }).click()
  await expect(column).not.toHaveAttribute('data-wip-over')
  await expect(column.locator('[data-wip-exceeded]')).toHaveCount(0)
  expect((await rpc('boards.details', board.id)).columns[1].wipLimit).toBeNull()
  await rpc('boards.remove', board.id)
})

test('a card from the quick field opens for reading, not in «Редагувати»', async ({ vault }) => {
  const { win, rpc, go } = vault
  const tag = uid()
  const board = await rpc('boards.create', { title: `Швидка ${tag}` })
  const { columns } = await rpc('boards.details', board.id)
  await go(`/boards/${board.id}`)
  const backlog = win.locator(`[data-column="${columns[0].title}"]`)
  await backlog.getByRole('button', { name: 'Додати картку' }).click()
  const field = win.getByRole('textbox', { name: 'Назва нової картки' })
  await field.fill(`Швидка ${tag}`)
  await field.press('Enter')
  await expect(field).toHaveValue('')
  await field.press('Escape')
  await backlog.getByText(`Швидка ${tag}`).click()
  // The card opens in a sheet; the board's own header has a mode too.
  const sheet = win.getByRole('dialog').locator('[data-detail-mode]').first()
  await expect(sheet).toHaveAttribute('data-detail-mode', 'view')
  await win.keyboard.press('Escape')
  await rpc('boards.remove', board.id)
})
