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
  test.skip(new Date().getHours() < 1, 'the 30-minute record would start yesterday')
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

  // The card: its 30 minutes, then 15 more by hand → «Усього 45 хв».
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
