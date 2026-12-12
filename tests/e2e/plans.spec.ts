import type { Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * Finance stage 3 through the UI: a plan created with N opens with its verdict, how it was counted and the schedule;
 * an option applies to the plan only on its button; the trash takes the plan. The numbers themselves are checked by
 * the engine's unit tests — the app here is shared with other specs, so the assumptions are set to known values.
 */

const blur = (win: Page): Promise<void> =>
  win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

function monthAhead(n: number): string {
  const d = new Date()
  const m = new Date(d.getFullYear(), d.getMonth() + n, 1)
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
}

test.describe('фінанси: фінплани', () => {
  test.beforeEach(async ({ vault }) => {
    // Known assumptions: a big own income, a rate for every foreign currency other specs may have used.
    await vault.rpc('plans.setAssumptions', {
      incomeMode: 'own',
      incomeOwn: 10_000_000,
      margin: 0,
      inHand: [],
      rates: ['USD', 'EUR', 'PLN', 'GBP'].map((currency) => ({ currency, sell: 40, buy: 41 }))
    })
  })

  test('N → «Новий план» → вердикт, «Як пораховано», графік; варіант змінює план лише кнопкою', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const name = `Машина ${uid()}`

    await go('/finance/plans')
    await expect(
      win.locator('[data-slot="page-header"]').getByRole('button', { name: 'Новий план' })
    ).toBeVisible()
    await blur(win)
    await win.keyboard.press('n')
    const dialog = win.getByRole('dialog', { name: 'Новий план' })
    await expect(dialog).toBeVisible()
    const submit = dialog.getByRole('button', { name: 'Створити план' })
    await expect(submit).toBeDisabled()
    await dialog.getByLabel('Назва').fill(name)
    await dialog.getByLabel('Сума', { exact: true }).fill('200000')
    await expect(submit).toBeEnabled()
    await submit.click()
    await expect(dialog).toBeHidden()

    const pane = win.locator('[data-detail-mode]')
    await expect(pane).toHaveAttribute('data-detail-mode', 'view')
    await expect(pane.getByRole('heading', { name })).toBeVisible()
    await expect(pane.locator('[data-plan-verdict="fits"]')).toBeVisible()
    await expect(pane.getByText(/Встигаєте до/)).toBeVisible()
    await expect(pane.getByText('Доступно цьому плану')).toBeVisible()
    await expect(pane.getByRole('table')).toBeVisible()
    // Nothing about the answer is stored: the plan keeps only what was asked.
    const plan = (await rpc('plans.list', {})).find((p: { title: string }) => p.title === name)
    expect(plan).toMatchObject({ amount: 200000, saved: 0, deadline: monthAhead(12) })

    // Too much by next month: «Не встигаєте» with computed options; the deadline changes only on «Перенести термін».
    await rpc('plans.update', {
      id: plan.id,
      patch: { amount: 100_000_000, startMonth: monthAhead(1), deadline: monthAhead(1) }
    })
    await expect(pane.locator('[data-plan-verdict="short"]')).toBeVisible()
    expect((await rpc('plans.get', plan.id)).deadline).toBe(monthAhead(1))
    await pane.getByRole('button', { name: 'Перенести термін' }).click()
    await expect
      .poll(async () => (await rpc('plans.get', plan.id)).deadline)
      .not.toBe(monthAhead(1))
    await expect(pane.locator('[data-plan-verdict="fits"]')).toBeVisible()

    // The trash takes it (and «Скасувати» in the toast would bring it back).
    await pane.getByRole('button', { name: 'У кошик' }).click()
    await expect.poll(async () => (await rpc('plans.get', plan.id)) === null).toBe(true)
  })

  test('«Скільки є зараз» — залишки окремо від планів; припущення змінюються біля рядка', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const plan = await rpc('plans.create', {
      title: `Подушка ${uid()}`,
      kind: 'cushion',
      cushionMonths: 3,
      startMonth: monthAhead(1),
      deadline: monthAhead(6)
    })
    await go(`/finance/plans?open=${plan.id}`)
    const pane = win.locator('[data-detail-mode]')
    await expect(pane.locator('[data-plan-verdict]')).toBeVisible()

    // The margin is edited next to its line and counts for every plan.
    await pane.getByRole('button', { name: 'Змінити запас' }).click()
    const margin = win.getByLabel('Запас на місяць')
    await margin.fill('1500')
    await margin.press('Enter')
    await expect.poll(async () => (await rpc('plans.assumptions')).margin).toBe(1500)
    await win.keyboard.press('Escape')

    // Money in hand counts only in the month it is set in: main stamps the month, whatever the caller sends.
    const inHand = await rpc('plans.setAssumptions', {
      inHand: [{ currency: 'UAH', amount: 5000 }],
      inHandMonth: '2000-01'
    })
    expect(inHand).toMatchObject({
      inHand: [{ currency: 'UAH', amount: 5000 }],
      inHandMonth: monthAhead(0)
    })

    const balanceName = `Картка ${uid()}`
    await win.getByRole('button', { name: 'Скільки є зараз' }).click()
    const dialog = win.getByRole('dialog', { name: 'Скільки є зараз' })
    await dialog.getByLabel('Де гроші').fill(balanceName)
    await dialog.getByLabel('Де гроші').press('Tab')
    await expect(dialog.getByLabel('Сума', { exact: true })).toBeFocused()
    await win.keyboard.type('50000')
    await dialog.getByRole('button', { name: 'Додати' }).click()
    await expect(dialog.getByText(balanceName, { exact: true })).toBeVisible()
    // The form is emptied for the next entry by the program: quiet, not «Заповніть це поле» in red.
    await expect(dialog.getByLabel('Де гроші')).toHaveValue('')
    await expect(dialog.locator('[data-missing], [data-invalid="true"]')).toHaveCount(0)
    await expect(dialog.getByText('Заповніть це поле')).toHaveCount(0)
    // A balance never becomes «already saved» by itself.
    expect((await rpc('plans.get', plan.id)).saved).toBe(0)
    await win.keyboard.press('Escape')
    await expect(pane.getByText(new RegExp(`${balanceName}`))).toBeVisible()
  })
  test('«Редагувати»: «Закрити борги» → «Відкласти суму» чекає суму, а не відмовляє', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const plan = await rpc('plans.create', {
      title: `Борги ${uid()}`,
      kind: 'payoff',
      startMonth: monthAhead(1),
      deadline: monthAhead(3)
    })
    await go(`/finance/plans?open=${plan.id}`)
    const pane = win.locator('[data-detail-mode]')
    await expect(pane.locator('[data-plan-verdict]')).toBeVisible()
    await blur(win)
    await win.keyboard.press('e')
    await expect(pane).toHaveAttribute('data-detail-mode', 'edit')
    // A payoff plan has the same field under another name: money already there for its debts.
    await expect(pane.getByLabel('Уже є на ці борги')).toBeVisible()
    await pane.getByRole('radio', { name: 'Відкласти суму' }).click()
    await expect(pane.getByRole('alert')).toHaveText(/Вкажіть суму/)
    expect((await rpc('plans.get', plan.id)).kind).toBe('payoff')
    const amount = pane.getByLabel('Сума', { exact: true })
    await amount.fill('50000')
    await amount.press('Enter')
    await expect.poll(async () => (await rpc('plans.get', plan.id)).kind).toBe('save')
    expect((await rpc('plans.get', plan.id)).amount).toBe(50000)
    await expect(pane.getByRole('alert')).toHaveCount(0)
  })
  test('після «Перенести термін» правка іншого поля не повертає старий термін; варіанти рахуються у фоні', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const plan = await rpc('plans.create', {
      title: `Велика ціль ${uid()}`,
      amount: 100_000_000,
      startMonth: monthAhead(1),
      deadline: monthAhead(1)
    })
    await go(`/finance/plans?open=${plan.id}`)
    const pane = win.locator('[data-detail-mode]')
    await expect(pane.locator('[data-plan-verdict="short"]')).toBeVisible()
    // Counted in a worker: the button comes when the count is done.
    await pane.getByRole('button', { name: 'Перенести термін' }).click()
    await expect
      .poll(async () => (await rpc('plans.get', plan.id)).deadline)
      .not.toBe(monthAhead(1))
    const moved = (await rpc('plans.get', plan.id)).deadline
    await blur(win)
    await win.keyboard.press('e')
    await expect(pane).toHaveAttribute('data-detail-mode', 'edit')
    const saved = pane.getByLabel('Уже відкладено')
    await saved.fill('1000')
    await saved.press('Enter')
    await expect.poll(async () => (await rpc('plans.get', plan.id)).saved).toBe(1000)
    expect((await rpc('plans.get', plan.id)).deadline).toBe(moved)
  })

  test('«Відкласти»: внесок у факті місяця, видаляється з історії; «Внести платіж» пише в історію боргу', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const plan = await rpc('plans.create', {
      title: `Подушка ${uid()}`,
      kind: 'cushion',
      amount: 30000,
      startMonth: monthAhead(0),
      deadline: monthAhead(2)
    })
    await go(`/finance/plans?open=${plan.id}`)
    const pane = win.locator('[data-detail-mode]')
    await expect(pane.locator('[data-plan-verdict="fits"]')).toBeVisible()
    await expect(pane.locator('[data-plan-month]')).toBeVisible()

    // Works in view mode: a fact, not a field of the plan.
    await pane.getByRole('button', { name: 'Відкласти', exact: true }).click()
    const dialog = win.getByRole('dialog', { name: 'Відкласти' })
    await dialog.getByLabel('Сума', { exact: true }).fill('5000')
    await dialog.getByRole('button', { name: 'Відкласти', exact: true }).click()
    await expect(dialog).toBeHidden()
    const mine = async (): Promise<{ id: string; amount: number }[]> =>
      (
        (await rpc('plans.context')).contributions as {
          id: string
          planId: string
          amount: number
        }[]
      ).filter((c) => c.planId === plan.id)
    await expect.poll(async () => (await mine()).map((c) => c.amount)).toEqual([5000])
    await expect(pane.locator('[data-plan-month]')).toContainText(/відкладено 5\s000/)
    // Never an expense and never a change of «Уже відкладено» itself.
    expect((await rpc('plans.get', plan.id)).saved).toBe(0)

    await pane.getByRole('button', { name: 'Видалити внесок' }).click()
    await win.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click()
    await expect.poll(async () => (await mine()).length).toBe(0)

    // A payoff plan pays through the debt's own history: one record, seen by Борги and the plan alike.
    const debt = await rpc('debts.create', {
      title: `Позика ${uid()}`,
      startBalance: 4000,
      startAt: Date.now() - 86_400_000
    })
    const payoff = await rpc('plans.create', {
      title: `Борг ${uid()}`,
      kind: 'payoff',
      debtIds: [debt.id],
      startMonth: monthAhead(0),
      deadline: monthAhead(2)
    })
    await go(`/finance/plans?open=${payoff.id}`)
    await expect(pane.locator('[data-plan-verdict]')).toBeVisible()
    await pane.getByRole('button', { name: 'Внести платіж' }).click()
    const pay = win.getByRole('dialog', { name: 'Внести платіж' })
    await pay.getByLabel('Сума платежу').fill('1000')
    await pay.getByRole('button', { name: 'Додати' }).click()
    await expect(pay).toBeHidden()
    await expect.poll(async () => (await rpc('debts.get', debt.id)).balance).toBe(3000)
    await expect(pane.getByText(`Платіж: ${debt.title}`)).toBeVisible()
  })
})
