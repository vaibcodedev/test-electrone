import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { expect, test, uid } from './fixtures'

/**
 * The app-wide timer: one at a time across cards and CRM projects, seen in the title bar from every page;
 * manual time on a card adds to its «Усього». RPC prepares data and fast-forwards the clock (a stop under a
 * minute is dropped by design).
 */
test('таймер картки → плашка → проєкт зупиняє картку → «Стоп» → час вручну → сума', async ({
  vault
}) => {
  test.setTimeout(90_000)
  test.skip(new Date().getHours() < 2, 'the 30-minute record would start yesterday')
  const { win, rpc, go } = vault
  if (await rpc('timer.running')) await rpc('timer.stop')
  const tag = uid()
  const board = await rpc('boards.create', { title: `Таймер ${tag}` })
  const { columns } = await rpc('boards.details', board.id)
  const card = await rpc('cards.create', {
    boardId: board.id,
    columnId: columns[0].id,
    title: `Верстка ${tag}`
  })
  const project = await rpc('projects.create', {
    title: `Сайт ${tag}`,
    billing: 'hourly',
    rate: 20
  })
  const pill = win.locator('[data-timer-pill]')

  // ▶ in the card's header (while reading): the title bar shows the card and its clock.
  await go(`/cards/${card.id}`)
  await win.locator('[data-timer-button="idle"]').click()
  await expect(win.getByText('Таймер запущено')).toBeVisible()
  await expect(pill).toContainText(card.title)
  await expect(win.locator('[data-timer-button="running"]')).toBeVisible()
  const onCard = await rpc('timer.running')
  expect(onCard).toMatchObject({ entityType: 'card', entityId: card.id, title: card.title })
  await rpc('timer.update', { id: onCard.id, patch: { startedAt: Date.now() - 30 * 60_000 } })

  // A start in a CRM project stops the card's timer; the card keeps its 30 minutes.
  await go(`/projects/${project.id}`)
  await expect(
    win.getByText(`Зараз іде таймер у «${card.title}» — його буде зупинено`)
  ).toBeVisible()
  await win.getByRole('textbox', { name: 'Над чим працюєте' }).fill(`Дзвінок ${tag}`)
  await win.getByRole('button', { name: 'Почати' }).click()
  await expect(pill).toContainText(project.title)
  expect(await rpc('timer.running')).toMatchObject({ entityType: 'project', entityId: project.id })
  const cardRecords = await rpc('timer.list', { type: 'card', id: card.id })
  expect(cardRecords).toHaveLength(1)
  expect(cardRecords[0]).toMatchObject({ minutes: 30 })
  expect(cardRecords[0].endedAt).not.toBeNull()

  // ■ in the title bar: the project's run is under a minute — not saved, and said so.
  await pill.getByRole('button', { name: 'Стоп' }).click()
  await expect(win.getByText('Менше хвилини — запис не збережено')).toBeVisible()
  await expect(pill).toHaveCount(0)
  expect(await rpc('timer.running')).toBeNull()
  expect(await rpc('timer.list', { type: 'project', id: project.id })).toHaveLength(0)

  // The card: its 30 minutes, then 15 more by hand → «Усього 45 хв». Its 30 minutes go an hour back first: a record by
  // hand may not lie over another one of the card (the same hours would count twice).
  await rpc('timer.update', {
    id: cardRecords[0].id,
    patch: { startedAt: Date.now() - 90 * 60_000, endedAt: Date.now() - 60 * 60_000 }
  })
  await go(`/cards/${card.id}`)
  // The card opens as a sheet over its board (which has its own «Редагувати»).
  const sheet = win.getByRole('dialog')
  const total = sheet.locator('[data-time-total]')
  await expect(total).toContainText('30 хв')
  await sheet.locator('[data-edit-detail]').click()
  await sheet.getByRole('button', { name: 'Вручну' }).click()
  const form = sheet
    .locator('form')
    .filter({ has: win.getByRole('button', { name: 'Додати', exact: true }) })
  await form.getByPlaceholder('Напр.: 90').fill('15')
  await form.getByPlaceholder('Напр.: Верстка кошика').fill(`Правки ${tag}`)
  await form.getByRole('button', { name: 'Додати', exact: true }).click()
  await expect(win.getByText('Час додано')).toBeVisible()
  await expect(total).toContainText('45 хв')
  expect(await rpc('timer.summary', { type: 'card', id: card.id })).toMatchObject({
    totalMinutes: 45,
    count: 2
  })
  await win.keyboard.press('Escape')
  await rpc('boards.remove', board.id)
  await rpc('projects.remove', project.id)
})

test('локальний проєкт: ▶ у шторці, Ctrl+Shift+T зупиняє й запускає, «Прибрати з Vault» забирає час', async ({
  vault
}) => {
  test.setTimeout(90_000)
  const { win, rpc, go } = vault
  if (await rpc('timer.running')) await rpc('timer.stop')
  const project = await rpc('devProjects.create', {
    name: `Локальний ${uid()}`,
    path: mkdtempSync(join(tmpdir(), 'vault-e2e-dev-'))
  })
  const pill = win.locator('[data-timer-pill]')
  await go(`/dev?open=${project.id}`)
  const sheet = win.getByRole('dialog')
  await sheet.locator('[data-timer-button="idle"]').click()
  await expect(pill).toContainText(project.name)
  expect(await rpc('timer.running')).toMatchObject({
    entityType: 'devProject',
    entityId: project.id,
    title: project.name
  })

  // Ctrl+Shift+T by the physical key: stops the running timer (under a minute — not kept)…
  await win.keyboard.press('Control+Shift+KeyT')
  // A toast of an earlier spec in the shared app may still be up: the newest one is ours.
  await expect(win.getByText('Менше хвилини — запис не збережено').last()).toBeVisible()
  await expect(pill).toHaveCount(0)
  // …and starts it again on the open record (the sheet).
  await win.keyboard.press('Control+Shift+KeyT')
  await expect(pill).toContainText(project.name)
  const run = await rpc('timer.running')
  await rpc('timer.update', { id: run.id, patch: { startedAt: Date.now() - 20 * 60_000 } })
  await expect(sheet.locator('[data-time-total]')).toContainText('20 хв')

  // «Прибрати з Vault» says the time goes too, and takes it: no running timer, no records.
  await sheet.getByRole('button', { name: 'Прибрати з Vault' }).click()
  const ask = win.getByRole('alertdialog')
  await expect(ask).toContainText('і записаний час')
  await ask.getByRole('button', { name: 'Прибрати' }).click()
  await expect(pill).toHaveCount(0)
  expect(await rpc('timer.running')).toBeNull()
  expect(await rpc('timer.list', { type: 'devProject', id: project.id })).toEqual([])
})

test('прогін чек-листа: таймер у шапці, у шаблона — ні; без відкритого запису Ctrl+Shift+T підказує', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  if (await rpc('timer.running')) await rpc('timer.stop')
  const template = await rpc('checklists.create', { title: `Реліз ${uid()}`, kind: 'template' })
  await rpc('checklists.addItem', { checklistId: template.id, text: 'Зібрати' })
  const run = await rpc('checklists.instantiate', {
    templateId: template.id,
    title: `${template.title} — прогін`
  })

  await go(`/checklists/${template.id}`)
  await expect(win.getByRole('button', { name: 'Запустити прогін' })).toBeVisible()
  await expect(win.locator('[data-timer-button]')).toHaveCount(0)

  await go(`/checklists/${run.id}`)
  await win.locator('[data-timer-button="idle"]').click()
  await expect(win.locator('[data-timer-pill]')).toContainText(run.title)
  expect(await rpc('timer.running')).toMatchObject({ entityType: 'checklist', entityId: run.id })
  await rpc('timer.stop')

  // A page without a timed record: the key says where the timer runs instead of doing nothing.
  await go('/ideas')
  await win.keyboard.press('Control+Shift+KeyT')
  await expect(win.getByText(/Відкрийте картку, проєкт, прогін чек-листа/)).toBeVisible()
  expect(await rpc('timer.running')).toBeNull()
  await rpc('checklists.remove', run.id)
  await rpc('checklists.remove', template.id)
})

test('«Налаштування → Таймер»: поріг «Вас не було» зберігається', async ({ vault }) => {
  const { win, rpc, go } = vault
  await go('/settings#timer')
  const select = win.locator('[data-timer-idle]')
  await expect(select).toContainText('Після 10 хв')
  await select.click()
  await win.getByRole('option', { name: 'Після 30 хв' }).click()
  await expect.poll(async () => (await rpc('settings.get')).timerIdleMinutes).toBe(30)
  await select.click()
  await win.getByRole('option', { name: 'Не питати' }).click()
  await expect.poll(async () => (await rpc('settings.get')).timerIdleMinutes).toBe(0)
  await rpc('settings.update', { timerIdleMinutes: 10 })
})

test('«Підсумки тижня»: час картки — у рядку її дошки', async ({ vault }) => {
  test.skip(new Date().getHours() < 1, 'the record would start before the week on Monday night')
  const { win, rpc, go } = vault
  const board = await rpc('boards.create', { title: `Тижнева ${uid()}` })
  const { columns } = await rpc('boards.details', board.id)
  const card = await rpc('cards.create', {
    boardId: board.id,
    columnId: columns[0].id,
    title: 'Завдання'
  })
  const t = Date.now()
  await rpc('timer.create', {
    type: 'card',
    id: card.id,
    startedAt: t - 40 * 60_000,
    endedAt: t - 10 * 60_000
  })
  await go('/review')
  const row = win.locator('[data-time-by] li').filter({ hasText: board.title })
  await expect(row).toContainText('30 хв')
  await row.getByRole('button', { name: board.title }).click()
  await expect.poll(() => win.evaluate(() => window.location.hash)).toBe(`#/boards/${board.id}`)
  await rpc('boards.remove', board.id)
})
