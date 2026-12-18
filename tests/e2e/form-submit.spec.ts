import { expect, test, uid } from './fixtures'

/**
 * Every create / save form (docs/design-system.md → Формы): the submit is off while a required field is empty or a
 * field shows an error, Enter sends nothing then, and the reason is in the button's tooltip.
 */

test('«Нова подія» with an empty title: «Додати» off, Enter creates nothing, a title turns it on', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const title = `Подія ${uid()}`
  const count = async (): Promise<number> =>
    ((await rpc('events.list', { limit: 1000 })) as { title: string }[]).length
  const before = await count()
  await go('/calendar')
  await win.getByRole('button', { name: 'Подія', exact: true }).click()
  const dialog = win.getByRole('dialog', { name: 'Нова подія' })
  const name = dialog.getByLabel('Назва')
  const add = dialog.getByRole('button', { name: 'Додати', exact: true })
  await expect(name).toBeFocused()
  // Pristine: no red on open, but the button is already off and says why.
  await expect(add).toBeDisabled()
  await expect(name).not.toHaveAttribute('aria-invalid', 'true')
  await expect(dialog.getByText('Заповніть це поле')).toHaveCount(0)
  await add.locator('xpath=..').focus()
  await expect(win.getByRole('tooltip')).toContainText('Заповніть: Назва')

  // Enter in the empty title: nothing is created, the field says what is missing.
  await name.focus()
  await win.keyboard.press('Enter')
  await expect(dialog.getByText('Заповніть це поле')).toBeVisible()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(dialog).toBeVisible()
  expect(await count()).toBe(before)

  // Spaces are no title either.
  await name.fill('   ')
  await expect(add).toBeDisabled()

  await name.fill(title)
  await expect(add).toBeEnabled()
  await expect(name).not.toHaveAttribute('aria-invalid', 'true')
  await add.click()
  await expect(dialog).toBeHidden()
  await expect
    .poll(async () =>
      ((await rpc('events.list', { limit: 1000 })) as { title: string }[]).some(
        (e) => e.title === title
      )
    )
    .toBe(true)
})

test('«Нова мітка»: no «Створити» while empty, Enter adds nothing, a name adds the tag', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const name = `мітка-${uid()}`
  const tags = async (): Promise<string[]> =>
    ((await rpc('tags.list')) as { name: string }[]).map((t) => t.name)
  const before = (await tags()).length
  await go('/tags')
  const field = win.getByRole('textbox', { name: 'Нова мітка' })
  const add = win.getByRole('button', { name: 'Створити: нова мітка' })
  await expect(add).toHaveCount(0)
  await field.focus()
  await win.keyboard.press('Enter')
  await win.waitForTimeout(300)
  expect((await tags()).length).toBe(before)

  await field.fill(name)
  await expect(add).toBeEnabled()
  await field.press('Enter')
  await expect.poll(tags).toContain(name)
  await expect(field).toHaveValue('')
  await expect(add).toHaveCount(0)
})

test('«Новий план»: a double Enter before the dialog re-renders creates one plan', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const name = `План ${uid()}`
  const count = async (): Promise<number> =>
    ((await rpc('plans.list', {})) as { title: string }[]).filter((p) => p.title === name).length
  await go('/finance/plans')
  await win.locator('[data-slot="page-header"]').getByRole('button', { name: 'Новий план' }).click()
  const dialog = win.getByRole('dialog', { name: 'Новий план' })
  await dialog.getByLabel('Назва').fill(name)
  await dialog.getByLabel('Сума', { exact: true }).fill('1000')
  await expect(dialog.getByRole('button', { name: 'Створити план' })).toBeEnabled()
  // Three submits in one task: none of them sees `pending` yet (a frozen page let queued Enters through).
  await dialog.locator('form').evaluate((f: HTMLFormElement) => {
    f.requestSubmit()
    f.requestSubmit()
    f.requestSubmit()
  })
  await expect(dialog).toBeHidden()
  await expect.poll(count).toBe(1)
  await win.waitForTimeout(500)
  expect(await count()).toBe(1)
})
