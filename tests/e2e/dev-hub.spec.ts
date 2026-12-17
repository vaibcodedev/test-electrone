import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, resizeWindow, test, uid, type Vault } from './fixtures'

/**
 * A local project as the centre of its work (план §8): the page gathers what is tied to it and offers the records
 * that mention its name; «Відкрити в …», «Термінал тут» and «Папка» go through the Outside port (a test run starts
 * nothing, it reports `vault:outside`); «Перевірити залежності» shows npm's answer (canned in a test run, no npm).
 */

function projectFolder(pkg: object | null): string {
  const dir = mkdtempSync(join(tmpdir(), 'vault-e2e-hub-'))
  if (pkg) writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg))
  return dir
}

/** What main was asked to do outside the app since the call. */
async function watchOutside(vault: Vault): Promise<() => Promise<[string, string][]>> {
  await vault.app.evaluate(({ app }) => {
    const g = globalThis as unknown as { __outside: [string, string][] }
    g.__outside = []
    const events: NodeJS.EventEmitter = app
    events.removeAllListeners('vault:outside')
    events.on('vault:outside', (action: string, target: string) =>
      g.__outside.push([action, target])
    )
  })
  return () =>
    vault.app.evaluate(() => (globalThis as unknown as { __outside: [string, string][] }).__outside)
}

test('сторінка проєкту: згадки → «Зв’язати всі», пов’язане за видом і за міткою', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const name = `hub-${uid()}`
  const project = await rpc('devProjects.create', { name, path: projectFolder({ name }) })
  const mention = await rpc('notes.create', {
    title: 'План релізу',
    body: `Задеплоїти ${name} у п’ятницю`
  })
  const idea = await rpc('ideas.create', { title: `Темна тема для ${name}` })
  const snippet = await rpc('snippets.create', { title: 'Хук useScrollSpy', code: 'x' })
  await rpc('links.create', {
    fromType: 'devProject',
    fromId: project.id,
    toType: 'snippet',
    toId: snippet.id
  })
  const tag = await rpc('tags.create', { name })
  const problem = await rpc('problems.create', { title: 'Hydration mismatch', tagIds: [tag.id] })

  await go(`/dev?open=${project.id}`)
  const sheet = win.getByRole('dialog')
  const notice = sheet.locator('[data-suggestions-notice]')
  await expect(notice).toContainText(`2 записи згадують «${name}»`)

  // «Переглянути» → the list on «Пов’язане»: nothing is linked until asked.
  await notice.getByRole('button', { name: 'Переглянути' }).click()
  await expect(sheet.getByRole('tab', { name: /Пов’язане/ })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  const offered = sheet.locator('[data-mention-suggestions]')
  await expect(offered).toContainText('План релізу')
  await expect(offered).toContainText(`Темна тема для ${name}`)
  const related = sheet.locator('[data-related-records]')
  await expect(related).toContainText('Сніпети · 1')
  // Tied by the tag named like the project.
  await expect(related).toContainText('Проблеми · 1')
  await expect(related).toContainText(`мітка «${name}»`)
  expect((await rpc('links.list', { type: 'note', id: mention.id })).length).toBe(0)

  await offered.getByRole('button', { name: 'Зв’язати всі' }).click()
  await expect(win.getByText('Зв’язано 2 записи').last()).toBeVisible()
  await expect(offered).toHaveCount(0)
  await expect(related).toContainText('Нотатки · 1')
  await expect(related).toContainText('Інше · 1')
  // Seen from the note too: an ordinary link.
  const back = await rpc('links.list', { type: 'note', id: mention.id })
  expect(back.map((l: { id: string }) => l.id)).toEqual([project.id])

  // Ctrl+K finds the project, its page opens from there.
  const hits = await rpc('search.query', { text: name })
  expect(hits.map((h: { type: string }) => h.type)).toContain('devProject')

  await rpc('devProjects.remove', project.id)
  for (const [ns, id] of [
    ['notes', mention.id],
    ['ideas', idea.id],
    ['snippets', snippet.id],
    ['problems', problem.id]
  ])
    await rpc(`${ns}.remove`, id)
  await rpc('tags.remove', tag.id)
})

test('«Відкрити в VS Code», «Термінал тут», «Папка» нічого не запускають у прогоні — лише подія', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const path = projectFolder(null)
  const project = await rpc('devProjects.create', { name: `open-${uid()}`, path })
  const asked = await watchOutside(vault)
  await go(`/dev?open=${project.id}`)
  const sheet = win.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Відкрити в VS Code' }).click()
  await sheet.getByRole('button', { name: 'Термінал тут' }).click()
  await sheet.getByRole('button', { name: 'Папка', exact: true }).click()
  await expect.poll(async () => (await asked()).length).toBe(3)
  expect(await asked()).toEqual([
    ['runDetached', `code "${path}"`],
    ['runDetached', `wt -d "${path}"`],
    ['openPath', path]
  ])

  // «Типовий редактор» decides which editor the button opens.
  await rpc('devProjects.update', { id: project.id, patch: { editor: 'cursor' } })
  await sheet.getByRole('button', { name: 'Відкрити в Cursor' }).click()
  await expect.poll(async () => (await asked()).at(-1)).toEqual(['runDetached', `cursor "${path}"`])
  await vault.app.evaluate(
    ({ app }) => void (app as NodeJS.EventEmitter).removeAllListeners('vault:outside')
  )
  await rpc('devProjects.remove', project.id)
})

test('«Перевірити залежності»: плитки, таблиця, дата; «Усе актуально»; без мережі — «Спробувати ще»; 960 px', async ({
  vault
}) => {
  const { app, win, rpc, go } = vault
  const project = await rpc('devProjects.create', {
    name: `deps-${uid()}`,
    path: projectFolder({ name: 'deps', dependencies: { react: '^18.3.1' } })
  })
  const clean = await rpc('devProjects.create', {
    name: `clean-${uid()}`,
    path: projectFolder({ name: 'clean', vaultFakeNpm: 'clean' })
  })
  const offline = await rpc('devProjects.create', {
    name: `offline-${uid()}`,
    path: projectFolder({ name: 'offline', vaultFakeNpm: 'offline' })
  })
  await resizeWindow(app, win, 960, 760)
  try {
    await go(`/dev?open=${project.id}`)
    const sheet = win.getByRole('dialog')
    await sheet.getByRole('tab', { name: 'Залежності' }).click()
    const panel = sheet.locator('[data-deps-panel]')
    await panel.getByRole('button', { name: 'Перевірити', exact: true }).click()
    const tiles = panel.locator('[data-size="compact"]')
    await expect(tiles).toHaveCount(3)
    await expect(tiles.nth(0)).toContainText('Застарілих пакетів')
    await expect(tiles.nth(0)).toContainText('3')
    await expect(tiles.nth(1)).toContainText('Вразливостей')
    await expect(tiles.nth(1)).toContainText('3')
    await expect(tiles.nth(2)).toContainText('Критичних')
    await expect(tiles.nth(2)).toContainText('1')
    await expect(panel.locator('[data-deps-checked]')).toHaveText('Перевірено щойно')
    await expect(panel.locator('[data-package="react"]')).toContainText('19.2.0')
    await expect(panel.locator('[data-package="react"]')).toContainText('major')
    await expect(panel.locator('[data-package="zod"]')).toContainText('patch')
    // The sheet fits a 960 window: nothing sticks out sideways.
    const overflow = await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    // Stored with the project: the next opening shows it without running npm.
    expect((await rpc('devProjects.get', project.id)).deps.outdated).toHaveLength(3)
    await panel.getByRole('button', { name: 'Перевірити ще раз' }).waitFor()

    await go(`/dev?open=${clean.id}`)
    await sheet.getByRole('tab', { name: 'Залежності' }).click()
    await panel.getByRole('button', { name: 'Перевірити', exact: true }).click()
    await expect(panel.locator('[data-deps-clean]')).toContainText('Усе актуально')
    await expect(panel.locator('[data-size="compact"]')).toHaveCount(0)

    await go(`/dev?open=${offline.id}`)
    await sheet.getByRole('tab', { name: 'Залежності' }).click()
    await panel.getByRole('button', { name: 'Перевірити', exact: true }).click()
    const failed = panel.locator('[data-deps-error]')
    await expect(failed).toContainText(
      'Немає зв’язку з реєстром npm — перевірте інтернет і спробуйте ще раз.'
    )
    await expect(failed.getByRole('button', { name: 'Спробувати ще' })).toBeEnabled()
    expect((await rpc('devProjects.get', offline.id)).deps).toBeNull()
  } finally {
    await resizeWindow(app, win, 1440, 900)
    await rpc('devProjects.remove', project.id)
    await rpc('devProjects.remove', offline.id)
    await rpc('devProjects.remove', clean.id)
  }
})
