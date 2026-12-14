import type { Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * Finance stage 2 through the UI: a debt created with N, a repayment that only moves the balance, a repayment over the
 * balance that must be decided, interest that becomes a month expense exactly once (read-only in «Витрати»), the
 * trash taking it all away.
 */

function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const blur = (win: Page): Promise<void> =>
  win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

test.describe('фінанси: борги', () => {
  test('N → «Новий борг» → платіж → переплата вирішується явно → закрито', async ({ vault }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const name = `Друг ${uid()}`
    const month = currentMonth()
    const totals = async (): Promise<string> => {
      const m = await rpc('finance.month', { month })
      return JSON.stringify([m.expenses, m.otherIncome])
    }
    const before = await totals()

    await go('/finance/debts')
    await expect(
      win.locator('[data-slot="page-header"]').getByRole('button', { name: 'Новий борг' })
    ).toBeVisible()
    await blur(win)
    await win.keyboard.press('n')
    const dialog = win.getByRole('dialog', { name: 'Новий борг' })
    await expect(dialog).toBeVisible()
    const submit = dialog.getByRole('button', { name: 'Створити борг' })
    await expect(submit).toBeDisabled()
    await dialog.getByLabel('Кому винен').fill(name)
    await dialog.getByLabel('Залишок зараз').fill('1000')
    // A plain debt shows only its own fields: no rate, no grace period.
    await expect(dialog.getByLabel('Ставка')).toHaveCount(0)
    await expect(submit).toBeEnabled()
    await submit.click()
    await expect(dialog).toBeHidden()

    const pane = win.locator('[data-detail-mode]')
    await expect(pane).toHaveAttribute('data-detail-mode', 'view')
    await expect(pane.getByRole('heading', { name })).toBeVisible()
    const debt = (await rpc('debts.list', { search: name }))[0]
    expect(debt).toMatchObject({ balance: 1000, status: 'open' })

    // A repayment moves the balance only: no expense, no income.
    await pane.getByRole('button', { name: 'Внести платіж' }).click()
    const pay = win.getByRole('dialog', { name: 'Внести платіж' })
    await pay.getByLabel('Сума платежу').fill('400')
    await pay.getByRole('button', { name: 'Додати' }).click()
    await expect(pay).toBeHidden()
    await expect.poll(async () => (await rpc('debts.get', debt.id)).balance).toBe(600)
    expect(await totals()).toBe(before)
    await expect(pane.getByText('Платіж').first()).toBeVisible()

    // More than the balance: the dialog asks, «Закрити борг» records the balance.
    await pane.getByRole('button', { name: 'Внести платіж' }).click()
    await pay.getByLabel('Сума платежу').fill('700')
    const add = pay.getByRole('button', { name: 'Додати' })
    await expect(pay.getByText(/Платіж більший за залишок/)).toBeVisible()
    await expect(add).toBeDisabled()
    await pay.getByRole('radio', { name: /Закрити борг/ }).click()
    await add.click()
    await expect(pay).toBeHidden()
    await expect.poll(async () => (await rpc('debts.get', debt.id)).status).toBe('closed')
    expect((await rpc('debts.get', debt.id)).balance).toBe(0)
    await expect(pane.getByText('Закрито').first()).toBeVisible()
  })

  test('відсотки — витрата місяця один раз, у «Витратах» лише для читання; лишаються, доки борг не видалено назавжди', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const name = `Кредитка ${uid()}`
    const month = currentMonth()
    const uah = async (): Promise<number> =>
      (await rpc('finance.month', { month })).expenses.UAH ?? 0
    const before = await uah()
    const debt = await rpc('debts.create', {
      title: name,
      kind: 'card',
      currency: 'UAH',
      startBalance: 5000,
      startAt: Date.now() - 86_400_000,
      rate: 3,
      ratePeriod: 'month'
    })

    await go(`/finance/debts?open=${debt.id}`)
    const pane = win.locator('[data-detail-mode]')
    // «Редагувати» (E) shows the card's own terms; nothing changed — Esc leaves quietly.
    await expect(pane).toHaveAttribute('data-detail-mode', 'view')
    await blur(win)
    await win.keyboard.press('e')
    await expect(pane).toHaveAttribute('data-detail-mode', 'edit')
    await expect(pane.getByLabel('Ставка', { exact: true })).toHaveValue('3')
    await expect(pane.getByLabel('Пільговий період до')).toBeVisible()
    await expect(pane.getByLabel('Залишилось платежів')).toHaveCount(0)
    await win.keyboard.press('Escape')
    await expect(pane).toHaveAttribute('data-detail-mode', 'view')
    await pane.getByRole('button', { name: 'Нараховано відсотки' }).click()
    const dialog = win.getByRole('dialog', { name: 'Нараховано відсотки' })
    await dialog.getByLabel('Нараховано').fill('120')
    await dialog.getByRole('button', { name: 'Додати' }).click()
    await expect(dialog).toBeHidden()
    await expect.poll(uah).toBe(before + 120)
    expect((await rpc('debts.get', debt.id)).balance).toBe(5120)

    // «Звірити залишок» higher than the history: it asks how much is interest; «усе — покупки» books no expense.
    await pane.getByRole('button', { name: 'Звірити залишок' }).click()
    const rec = win.getByRole('dialog', { name: 'Звірити залишок' })
    await rec.getByLabel('Залишок у банку зараз').fill('6120')
    const save = rec.getByRole('button', { name: 'Додати' })
    await expect(rec.getByLabel('З різниці — відсотки й комісії')).toBeVisible()
    await expect(save).toBeDisabled()
    await rec.getByRole('button', { name: 'Усе — покупки, без відсотків' }).click()
    await expect(save).toBeEnabled()
    await save.click()
    await expect(rec).toBeHidden()
    await expect.poll(async () => (await rpc('debts.get', debt.id)).balance).toBe(6120)
    expect(await uah()).toBe(before + 120)

    // «Витрати»: the row is there once, marked «борг», with no edit or delete — only a way to the debt.
    await go('/finance/expenses')
    const row = win.getByRole('row').filter({ hasText: name })
    await expect(row).toHaveCount(1)
    await expect(row.getByText('борг', { exact: true })).toBeVisible()
    await expect(row.getByRole('button', { name: 'Змінити' })).toHaveCount(0)
    await row.getByRole('button', { name: /Відкрити борг/ }).click()
    await expect(win).toHaveURL(new RegExp(`/finance/debts\\?open=${debt.id}`))

    // To the trash with its history: the interest was paid — the month keeps it until the debt is deleted for good.
    await rpc('debts.remove', debt.id)
    await expect.poll(uah).toBe(before + 120)
    await rpc('trash.restore', { type: 'debt', id: debt.id })
    await expect.poll(uah).toBe(before + 120)
    await rpc('debts.remove', debt.id)
    await rpc('trash.purge', { type: 'debt', id: debt.id })
    await expect.poll(uah).toBe(before)
  })

  test('«У кошик» з відкритого запису — без тосту «Не вдалося завантажити дані»', async ({
    vault
  }) => {
    test.setTimeout(60_000)
    const { win, rpc, go } = vault
    const name = `Позика ${uid()}`
    const debt = await rpc('debts.create', {
      title: name,
      currency: 'UAH',
      startBalance: 3000,
      startAt: Date.now() - 86_400_000
    })
    // A history to read by id: the pane asks for it again after every change.
    await rpc('debts.addEntry', { debtId: debt.id, kind: 'repay', at: Date.now(), amount: 500 })
    await go(`/finance/debts?open=${debt.id}`)
    const pane = win.locator('[data-detail-mode]')
    await expect(pane.getByRole('heading', { name })).toBeVisible()
    await expect(pane.getByText('Платіж').first()).toBeVisible()

    await pane.getByRole('button', { name: 'У кошик' }).click()
    // A debt with a history says what goes with it, then goes.
    await win.getByRole('alertdialog').getByRole('button', { name: 'У кошик' }).click()
    await expect(pane).toHaveCount(0)
    await expect.poll(async () => await rpc('debts.get', debt.id)).toBeNull()
    // Another change refetches everything active: the gone record's reads stay quiet.
    await rpc('debts.create', { title: `Ще ${uid()}`, startBalance: 10, startAt: Date.now() })
    await win.waitForTimeout(800)
    await expect(win.getByText('Не вдалося завантажити дані')).toHaveCount(0)
    await expect(win.getByText(/запис не знайдено/)).toHaveCount(0)
  })
})
