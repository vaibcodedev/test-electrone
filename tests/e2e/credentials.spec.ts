import { expect, test, uid } from './fixtures'

/**
 * Доступи за типами: a server access through the UI → its main line, «Термінал», the named copy of the address →
 * «Усі поля» opens the fields (the SSH command among them) → «+ Оплата»
 * makes a regular payment in Фінанси › Витрати with a link back; the client page lists the project's access under its
 * project. RPC checks where the UI can't see (the clipboard, the stored link).
 */
test.describe('доступи: сервер → команда SSH → оплата', () => {
  test('«Додати доступ» → «Сервер» → рядок user@host:port і команда SSH → «Оплата» → регулярний платіж у Фінансах', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go, app } = vault
    const token = uid()
    const label = `VPS ${token}`
    const host = `vps-${token}.example.com`
    const client = await rpc('clients.create', { name: `Клієнт ${token}` })
    const project = await rpc('projects.create', { title: `Сайт ${token}`, clientId: client.id })

    await go(`/projects/${project.id}`)
    await win.getByRole('button', { name: 'Додати доступ' }).click()
    const form = win.locator('[data-credential-form]')
    const submit = form.getByRole('button', { name: 'Додати доступ' })
    // The kind comes first: without it there are no fields and nothing to add.
    await expect(submit).toBeDisabled()
    await form.locator('[data-kind="server"]').click()
    // Name and host are the server's minimum (requiredOf).
    await form.getByLabel('Назва', { exact: true }).fill(label)
    await expect(submit).toBeDisabled()
    await form.getByLabel('Хост або IP', { exact: true }).fill(host)
    await form.getByLabel('Порт', { exact: true }).fill('2222')
    await form.getByLabel('Користувач', { exact: true }).fill('root')
    await form.getByLabel('Пароль', { exact: true }).fill(`pw-${token}`)
    await expect(submit).toBeEnabled()
    await submit.click()
    await expect(win.getByText('Доступ додано').first()).toBeVisible()

    const card = win.locator('[data-credential="server"]').filter({ hasText: label })
    await expect(card.locator('[data-credential-line]')).toHaveText(`root@${host}:2222`)
    // The password never comes to the page: dots until «Показати».
    await expect(card).not.toContainText(`pw-${token}`)

    // The server's one primary action; never clicked here — it would open a real terminal window.
    await expect(card.getByRole('button', { name: 'Термінал' })).toBeEnabled()
    // The copy beside the main line says what it copies.
    await card.getByRole('button', { name: 'Скопіювати адресу' }).click()
    await expect(win.getByText('Адресу скопійовано').first()).toBeVisible()
    expect(await app.evaluate(async ({ clipboard }) => clipboard.readText())).toBe(
      `root@${host}:2222`
    )

    // Folded, the fields aren't there at all; «Усі поля» opens them as a table.
    const fold = card.locator('[data-credential-fold]')
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expect(card.locator('[data-credential-field]')).toHaveCount(0)
    await fold.click()
    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await expect(card.locator('[data-credential-field="Хост"]')).toContainText(host)
    await expect(card.locator('[data-credential-field="Пароль"]')).not.toContainText(`pw-${token}`)
    await card.getByRole('button', { name: 'Скопіювати команду SSH' }).click()
    await expect(win.getByText('Команду SSH скопійовано').first()).toBeVisible()
    const copied = await app.evaluate(async ({ clipboard }) => clipboard.readText())
    expect(copied).toBe(`ssh -p 2222 root@${host}`)

    // «+ Оплата» → a new regular payment made from the access: its name comes along.
    await card.getByRole('button', { name: 'Оплата' }).click()
    await win.getByRole('menuitem', { name: 'Новий платіж…' }).click()
    const dialog = win.getByRole('dialog', { name: 'Новий регулярний платіж' })
    await expect(dialog.getByLabel('Назва', { exact: true })).toHaveValue(label)
    await dialog.getByLabel('Сума').fill('12')
    await dialog.getByLabel('Сума').blur()
    await dialog.getByRole('button', { name: 'Додати платіж' }).click()
    await expect(dialog).toBeHidden()
    await expect(card.locator('[data-credential-payment]')).toContainText(/12.*\/ міс/)

    const subs = await rpc('finance.subscriptions')
    const sub = subs.find((s: { title: string }) => s.title === label)
    expect(sub?.ownExpense).toBe(true)
    expect(sub?.credential?.owner).toEqual({ type: 'project', id: project.id })

    // The client page shows the project's access under its project (stored once, with its owner).
    await win.keyboard.press('Escape')
    await go(`/clients/${client.id}`)
    await expect(
      win.locator(`[data-credential-group="${project.id}"]`).getByText(label)
    ).toBeVisible()

    // Фінанси › Витрати (регулярні платежі): the row and its way back to the access.
    await go('/finance/expenses')
    const row = win.getByRole('row').filter({ hasText: label })
    await expect(row.first()).toBeVisible()
    await row
      .first()
      .getByRole('button', { name: `Доступ «${label}»` })
      .click()
    await expect(win).toHaveURL(new RegExp(`/projects/${project.id}`))
  })
})

test.describe('доступи: видалення клієнта', () => {
  test('«Видалити клієнта?» каже, скільки його доступів зникне разом із ним', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const client = await rpc('clients.create', { name: `Клієнт ${token}` })
    const project = await rpc('projects.create', { title: `Сайт ${token}`, clientId: client.id })
    for (const label of ['Хостинг', 'Пошта'])
      await rpc('credentials.create', { kind: 'account', clientId: client.id, label })
    // A project's access stays with the project: it is not counted.
    await rpc('credentials.create', { kind: 'account', projectId: project.id, label: 'Адмінка' })

    await go(`/clients/${client.id}`)
    await win.getByRole('button', { name: 'У кошик' }).click()
    const ask = win.getByRole('alertdialog', { name: 'Видалити клієнта?' })
    await expect(ask).toContainText('Разом із клієнтом у кошик підуть 2 доступи.')
    await expect(ask).toContainText('доступи з паролями й ключами зникнуть назавжди')
    await expect(ask).toContainText('1 проєкт лишиться без клієнта.')
    await ask.getByRole('button', { name: 'Скасувати' }).click()
    await expect(ask).toHaveCount(0)
    expect((await rpc('clients.get', client.id))?.name).toBe(`Клієнт ${token}`)
  })

  test('у кошику «Видалити назавжди?» і «Очистити кошик?» кажуть, скільки доступів зникне', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const client = await rpc('clients.create', { name: `Клієнт ${token}` })
    for (const label of ['Хостинг', 'Пошта'])
      await rpc('credentials.create', { kind: 'account', clientId: client.id, label })
    await rpc('clients.remove', client.id)

    await go('/trash')
    const row = win.locator('[data-slot="item"]').filter({ hasText: `Клієнт ${token}` })
    await row.getByRole('button', { name: 'Видалити назавжди' }).click()
    const ask = win.getByRole('alertdialog', { name: 'Видалити назавжди?' })
    await expect(ask).toContainText('Разом із клієнтом назавжди зникнуть 2 доступи.')
    await expect(ask).toContainText('Паролі й ключі відновити не вийде.')
    await ask.getByRole('button', { name: 'Скасувати' }).click()
    await expect(ask).toHaveCount(0)

    await win.getByRole('button', { name: 'Очистити', exact: true }).click()
    const empty = win.getByRole('alertdialog', { name: 'Очистити кошик?' })
    // Other tests may leave clients in the trash too: at least these two.
    await expect(empty).toContainText(/Разом із ними зникн\S+ \d+ доступ/)
    await expect(empty).toContainText('Паролі й ключі відновити не вийде.')
    await empty.getByRole('button', { name: 'Скасувати' }).click()
    await expect(empty).toHaveCount(0)
    const all: { kind: string; count: number }[] = await rpc('trash.impact')
    expect(all.find((i) => i.kind === 'credential')?.count ?? 0).toBeGreaterThanOrEqual(2)
  })

  test('проєкт із доступами й етапами оплати: «У кошик» і «Видалити назавжди» кажуть, що зникне', async ({
    vault
  }) => {
    const { win, rpc, go } = vault
    const token = uid()
    const title = `Сайт ${token}`
    const project = await rpc('projects.create', { title })
    for (const label of ['Хостинг', 'Адмінка'])
      await rpc('credentials.create', { kind: 'account', projectId: project.id, label })
    await rpc('payments.create', {
      projectId: project.id,
      amount: 100,
      currency: 'USD',
      status: 'expected'
    })

    await go(`/projects/${project.id}`)
    await win.getByRole('button', { name: 'У кошик' }).click()
    const ask = win.getByRole('alertdialog', { name: 'Видалити проєкт?' })
    await expect(ask).toContainText(
      'Разом із проєктом у кошик підуть 2 доступи і 1 етап оплати. Відновите проєкт — повернеться все.'
    )
    await ask.getByRole('button', { name: 'У кошик' }).click()
    await expect
      .poll(async () =>
        (await rpc('trash.list', { limit: 500 })).some((t: { id: string }) => t.id === project.id)
      )
      .toBe(true)

    await go('/trash')
    const row = win.locator('[data-slot=item]').filter({ hasText: title })
    await row.getByRole('button', { name: 'Видалити назавжди' }).click()
    const purge = win.getByRole('alertdialog', { name: 'Видалити назавжди?' })
    await expect(purge).toContainText(
      'Разом із проєктом назавжди зникнуть 2 доступи і 1 етап оплати.'
    )
    await expect(purge).toContainText('Паролі й ключі відновити не вийде.')
    await purge.getByRole('button', { name: 'Видалити назавжди', exact: true }).click()
    await expect(row).toHaveCount(0)
    expect(await rpc('trash.impact', { type: 'project', id: project.id })).toEqual([])
  })
})
