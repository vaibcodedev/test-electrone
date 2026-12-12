import type { Locator, Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * Finance flows, round 2 (docs/quality-pass.md §6): a regular payment → «paid» tick becomes this month's expense,
 * a different amount, untick; a withdrawal from a platform with a fee and a rate. Through the UI; RPC checks.
 */

function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
/** Grouped digits in any locale space (regular, no-break, narrow no-break). */
const money = (int: string): RegExp =>
  new RegExp(int.replace(/(\d)(?=(\d{3})+$)/g, '$1[\\s\\u00a0\\u202f]?'))

const subsCard = (win: Page): Locator =>
  win.locator('[data-slot="card"]').filter({ has: win.getByText(/^Регулярні платежі на /) })

test.describe('фінанси: регулярний платіж → оплата', () => {
  test('«Додати платіж» → галочка «оплачено» стає витратою → інша сума → зняти позначку', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const title = `Хостинг ${uid()}`
    const month = currentMonth()
    const paidRow = async (): Promise<
      { expenseId: string | null; paidAmount: number | null } | undefined
    > =>
      (await rpc('finance.subscriptionMonth', { month })).find(
        (r: { title: string }) => r.title === title
      )

    await go('/finance/expenses')
    await subsCard(win).getByRole('button', { name: 'Додати платіж' }).first().click()
    const dialog = win.getByRole('dialog', { name: 'Новий регулярний платіж' })
    const submit = dialog.getByRole('button', { name: 'Додати платіж' })
    // Name and amount are required: the button waits for both.
    await expect(submit).toBeDisabled()
    await dialog.getByLabel('Назва').fill(title)
    await expect(submit).toBeDisabled()
    await dialog.getByLabel('Сума').fill('12')
    await dialog.getByLabel('Сума').blur()
    await expect(submit).toBeEnabled()
    await submit.click()
    await expect(win.getByText('Платіж додано').first()).toBeVisible()
    await expect(dialog).toBeHidden()

    const row = subsCard(win).getByRole('row').filter({ hasText: title })
    await expect(row).toBeVisible()
    await expect(row).toContainText(money('12'))
    expect((await paidRow())?.expenseId).toBeNull()

    // Tick → the regular payment becomes this month's expense (a row in the expenses table too).
    await row.getByRole('checkbox', { name: /^Позначити .* оплаченим$/ }).click()
    await expect(row.getByRole('checkbox', { name: /^Зняти позначку оплати/ })).toBeChecked()
    await expect.poll(async () => (await paidRow())?.expenseId).toBeTruthy()
    await expect(win.getByRole('row').filter({ hasText: title })).toHaveCount(2)

    // Paid a different amount: the row says so.
    await row.getByRole('button', { name: 'Оплачено іншою сумою' }).click()
    const pop = win.locator('[data-slot="popover-content"]')
    const amount = pop.getByRole('textbox')
    await expect(amount).toBeFocused()
    await amount.fill('15')
    await pop.getByRole('button', { name: 'Позначити оплаченим' }).click()
    await expect(pop).toBeHidden()
    await expect(row).toContainText(/сплачено/)
    await expect.poll(async () => (await paidRow())?.paidAmount).toBe(15)

    // Untick → the expense is gone again.
    await row.getByRole('checkbox', { name: /^Зняти позначку оплати/ }).click()
    await expect(row.getByRole('checkbox', { name: /^Позначити .* оплаченим$/ })).not.toBeChecked()
    await expect.poll(async () => (await paidRow())?.expenseId).toBeNull()
    await expect(win.getByRole('row').filter({ hasText: title })).toHaveCount(1)

    // Delete asks first.
    await row.getByRole('button', { name: 'Видалити платіж' }).click()
    const ask = win.getByRole('alertdialog', { name: `Видалити платіж «${title}»?` })
    await ask.getByRole('button', { name: /Видалити/ }).click()
    await expect(win.getByText('Платіж видалено').first()).toBeVisible()
    await expect(row).toHaveCount(0)
  })
})

test.describe('фінанси: виведення', () => {
  test('«Додати виплату» з платформи: комісія й курс → «Надійде ≈» → рядок і менший баланс', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const method = `Payoneer ${uid()}`
    const balanceOf = async (id: string): Promise<number> =>
      (await rpc('finance.overview')).platformBalances.find(
        (b: { platformId: string }) => b.platformId === id
      )?.balance ?? 0
    const rich = (await rpc('finance.overview')).platformBalances
      .filter((b: { balance: number }) => b.balance > 0)
      .sort((a: { balance: number }, b: { balance: number }) => b.balance - a.balance)[0]
    test.skip(!rich || rich.balance < 10, 'seed has no platform with money on it')
    const amount = Math.min(10, Math.floor(rich.balance))
    const before = rich.balance

    await go('/finance/withdrawals')
    await win
      .locator('[data-slot="page-header"]')
      .getByRole('button', { name: 'Додати виплату' })
      .click()
    const dialog = win.getByRole('dialog', { name: 'Нова виплата' })
    const submit = dialog.getByRole('button', { name: 'Додати виплату' })
    // «Звідки» defaults to the platform with the most money.
    await expect(dialog.getByLabel('Звідки')).toContainText(rich.name)
    await expect(submit).toBeDisabled()

    await dialog.getByLabel('Сума', { exact: true }).fill(String(amount))
    // A fee above the amount is a typo: said at the field, the button stays off.
    await dialog.getByLabel('Комісія за виплату').fill(String(amount + 5))
    await dialog.getByLabel('Комісія за виплату').blur()
    await expect(dialog.getByText('Комісія більша за суму виплати')).toBeVisible()
    await expect(submit).toBeDisabled()
    await dialog.getByLabel('Комісія за виплату').fill('2')
    await dialog.getByLabel('Комісія за виплату').blur()
    await expect(dialog.getByText('Комісія більша за суму виплати')).toBeHidden()

    // USD → UAH: a new withdrawal never starts from a made-up rate 1 (last real rate or empty); 41 gives (amount − 2) × 41.
    const rate = dialog.getByLabel(/^Курс: 1 /)
    await expect(rate).not.toHaveValue('1')
    await rate.fill('41')
    await rate.blur()
    const received = (amount - 2) * 41
    await expect(dialog.getByText(/Надійде ≈/).locator('..')).toContainText(money(String(received)))
    await dialog.getByLabel('Спосіб').fill(method)
    await expect(submit).toBeEnabled()
    await submit.click()
    await expect(win.getByText('Виплату додано').first()).toBeVisible()
    await expect(dialog).toBeHidden()

    const row = win.getByRole('row').filter({ hasText: method })
    await expect(row).toBeVisible()
    await expect(row).toContainText(rich.name)
    await expect(row).toContainText(money(String(received)))
    await expect.poll(() => balanceOf(rich.platformId)).toBeCloseTo(before - amount, 2)
    const saved: { method: string; amount: number; received: number; fee: number; rate: number }[] =
      await rpc('finance.withdrawals', {})
    expect(saved.find((w) => w.method === method)).toMatchObject({
      amount,
      received,
      fee: 2,
      rate: 41
    })

    // Remove: asks, then the balance comes back.
    await row.getByRole('button', { name: 'Видалити виплату' }).click()
    await win
      .getByRole('alertdialog', { name: 'Видалити виплату?' })
      .getByRole('button', { name: /Видалити/ })
      .click()
    await expect(win.getByText('Виплату видалено').first()).toBeVisible()
    await expect(row).toHaveCount(0)
    await expect.poll(() => balanceOf(rich.platformId)).toBeCloseTo(before, 2)
  })
})

test.describe('CRM: дата оплати етапу', () => {
  test('«Оплачено» питає дату (без майбутніх днів); зміна статусу туди й назад її не губить', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const note = `Оплата ${uid()}`
    const project = await rpc('projects.create', { title: `Проєкт ${uid()}`, billing: 'hourly' })
    const created = await rpc('payments.create', { projectId: project.id, amount: 100, note })
    const stored = async (): Promise<{ status: string; paidAt: number | null }> =>
      (await rpc('payments.list', { projectId: project.id })).find(
        (p: { id: string }) => p.id === created.id
      )

    await go(`/projects/${project.id}`)
    const row = win.getByRole('row').filter({ hasText: note })
    await row.click({ button: 'right' })
    await win.getByRole('menuitem', { name: 'Змінити', exact: true }).click()
    const form = win.locator('form').filter({ has: win.getByPlaceholder('Напр.: за листопад') })
    await expect(form.getByLabel('Дата оплати')).toHaveCount(0)
    await form.getByRole('combobox', { name: 'Статус' }).click()
    await win.getByRole('option', { name: 'Оплачено', exact: true }).click()
    // Today by default; the calendar has no days after today.
    const date = form.getByLabel('Дата оплати')
    await expect(date).toBeVisible()
    await date.click()
    const today = new Date()
    const iso = (d: Date): string =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
    if (tomorrow.getMonth() === today.getMonth())
      await expect(win.locator(`[data-day="${iso(tomorrow)}"]`)).toHaveAttribute(
        'data-disabled',
        'true'
      )
    // The first of the month (or today on the 1st): the money counts in that month.
    const first = new Date(today.getFullYear(), today.getMonth(), 1)
    await win.locator(`[data-day="${iso(first)}"] button`).click()
    await form.getByRole('button', { name: 'Зберегти', exact: true }).click()
    await expect(win.getByText('Оплату оновлено').first()).toBeVisible()
    await expect.poll(async () => (await stored()).status).toBe('paid')
    const paidAt = (await stored()).paidAt!
    expect(iso(new Date(paidAt))).toBe(iso(first))

    // A mis-click in the row's status and back: the date stays the one typed, not today.
    const status = row.getByRole('combobox', { name: 'Статус оплати' })
    await status.click()
    await win.getByRole('option', { name: 'Очікується', exact: true }).click()
    await expect.poll(async () => (await stored()).status).toBe('expected')
    await status.click()
    await win.getByRole('option', { name: 'Оплачено', exact: true }).click()
    await expect.poll(async () => (await stored()).status).toBe('paid')
    expect((await stored()).paidAt).toBe(paidAt)
  })
})
