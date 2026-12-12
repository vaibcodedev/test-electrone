import type { Locator, Page } from '@playwright/test'
import { expect, test, uid } from './fixtures'

/**
 * Finance stage 1 through the UI: other income (a monthly one marked «Отримано», a one-off one) and «На життя»
 * (a limit, a quick purchase that counts against it). RPC checks the month totals.
 */

function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const card = (win: Page, title: RegExp): Locator =>
  win.locator('[data-slot="card"]').filter({ has: win.getByText(title) })

const blur = (win: Page): Promise<void> =>
  win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

test.describe('фінанси: інші доходи', () => {
  test('N → «Новий дохід» → «Щомісяця» → «Отримано» стає доходом місяця → зняти; разовий дохід', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const month = currentMonth()
    const salary = `Зарплата ${uid()}`
    const gift = `Подарунок ${uid()}`
    const otherUah = async (): Promise<number> =>
      (await rpc('finance.month', { month })).otherIncome.UAH ?? 0
    const before = await otherUah()

    await go('/finance/income')
    await expect(
      win.locator('[data-slot="page-header"]').getByRole('button', { name: 'Додати дохід' })
    ).toBeVisible()
    await blur(win)
    await win.keyboard.press('n')
    const first = win.getByRole('dialog', { name: 'Новий дохід' })
    await expect(first).toBeVisible()
    // The title field has focus: leaving it empty must not swallow this click (afterPress).
    await first.getByRole('radio', { name: 'Щомісяця' }).click()
    const dialog = win.getByRole('dialog', { name: 'Новий регулярний дохід' })
    await expect(dialog).toBeVisible()
    const submit = dialog.getByRole('button', { name: 'Додати дохід' })
    await expect(submit).toBeDisabled()
    await dialog.getByLabel('Назва').fill(salary)
    await dialog.getByLabel('Сума').fill('30000')
    await dialog.getByLabel('Сума').blur()
    await expect(submit).toBeEnabled()
    await submit.click()
    await expect(win.getByText('Регулярний дохід додано').first()).toBeVisible()
    await expect(dialog).toBeHidden()

    // Expected, not counted yet.
    const regular = card(win, /^Регулярні доходи на /)
    const row = regular.getByRole('row').filter({ hasText: salary })
    await expect(row).toBeVisible()
    expect(await otherUah()).toBe(before)

    // «Отримано» → an income of the month, once (a second mark replaces, never adds).
    await row.getByRole('checkbox', { name: /^Позначити .* отриманим$/ }).click()
    await expect(row.getByRole('checkbox', { name: /^Зняти позначку/ })).toBeChecked()
    await expect.poll(otherUah).toBe(before + 30000)
    const others = card(win, /^Інші доходи за /)
    await expect(others.getByRole('row').filter({ hasText: salary })).toHaveCount(1)

    // Received a different amount.
    await row.getByRole('button', { name: 'Отримано іншою сумою' }).click()
    const pop = win.locator('[data-slot="popover-content"]')
    await pop.getByRole('textbox').fill('31000')
    await pop.getByRole('button', { name: 'Позначити отриманим' }).click()
    await expect(pop).toBeHidden()
    await expect(row).toContainText(/отримано/)
    await expect.poll(otherUah).toBe(before + 31000)
    await expect(others.getByRole('row').filter({ hasText: salary })).toHaveCount(1)

    // Unmark → gone from the month again.
    await row.getByRole('checkbox', { name: /^Зняти позначку/ }).click()
    await expect.poll(otherUah).toBe(before)
    await expect(others.getByRole('row').filter({ hasText: salary })).toHaveCount(0)

    // «Скасувати» with the empty title still focused: no «Вкажіть назву» flashes while the dialog fades out.
    const header = win.locator('[data-slot="page-header"]')
    await header.getByRole('button', { name: 'Додати дохід' }).click()
    const cancelled = win.getByRole('dialog', { name: 'Новий дохід' })
    await expect(cancelled.getByLabel('Назва')).toBeFocused()
    await win.evaluate(() => {
      const w = window as unknown as { sawError?: boolean }
      w.sawError = false
      new MutationObserver(() => {
        if (document.body.textContent?.includes('Вкажіть назву')) w.sawError = true
      }).observe(document.body, { subtree: true, childList: true, characterData: true })
    })
    await cancelled.getByRole('button', { name: 'Скасувати' }).click()
    await expect(cancelled).toBeHidden()
    expect(await win.evaluate(() => (window as unknown as { sawError?: boolean }).sawError)).toBe(
      false
    )

    // One-off income from the lime button.
    await win
      .locator('[data-slot="page-header"]')
      .getByRole('button', { name: 'Додати дохід' })
      .click()
    const once = win.getByRole('dialog', { name: 'Новий дохід' })
    await once.getByLabel('Назва').fill(gift)
    await once.getByLabel('Сума').fill('500')
    await once.getByLabel('Сума').blur()
    await once.getByRole('button', { name: 'Додати дохід' }).click()
    await expect(win.getByText('Дохід додано').first()).toBeVisible()
    await expect(others.getByRole('row').filter({ hasText: gift })).toBeVisible()
    await expect.poll(otherUah).toBe(before + 500)
    // Contract-only numbers don't move.
    const report = await rpc('finance.month', { month })
    expect(report.incomeTotal.UAH ?? 0).toBeGreaterThanOrEqual(500)
  })
})

test.describe('фінанси: щотижневий дохід', () => {
  test('«Щотижня» → середа → рядок на кожну середу місяця → «Отримано» лише за свій день', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const month = currentMonth()
    const title = `Уроки ${uid()}`
    const [y, m] = month.split('-').map(Number)
    const days = Array.from(
      { length: new Date(y, m, 0).getDate() },
      (_, i) => new Date(y, m - 1, i + 1)
    ).filter((d) => d.getDay() === 3)
    const wednesdays = days.length
    // Added this month, a weekly income starts today: the Wednesdays already gone are not «не позначено».
    const today = new Date().getDate()
    const ahead = days.filter((d) => d.getDate() >= today).length
    const otherUah = async (): Promise<number> =>
      (await rpc('finance.month', { month })).otherIncome.UAH ?? 0
    const before = await otherUah()

    await go('/finance/income')
    await win
      .locator('[data-slot="page-header"]')
      .getByRole('button', { name: 'Додати дохід' })
      .click()
    await win
      .getByRole('dialog', { name: 'Новий дохід' })
      .getByRole('radio', { name: 'Щотижня' })
      .click()
    const dialog = win.getByRole('dialog', { name: 'Новий регулярний дохід' })
    await dialog.getByLabel('Назва').fill(title)
    await dialog.getByLabel('Сума').fill('1000')
    await dialog.getByLabel('Сума').blur()
    await dialog.getByLabel('День тижня').click()
    await win.getByRole('option', { name: 'Середа' }).click()
    await dialog.getByRole('button', { name: 'Додати дохід' }).click()
    await expect(dialog).toBeHidden()

    const rows = card(win, /^Регулярні доходи на /)
      .getByRole('row')
      .filter({ hasText: title })
    await expect(rows).toHaveCount(ahead)
    const created = (await rpc('finance.regularIncomes')).find(
      (r: { title: string }) => r.title === title
    )
    const now = new Date()
    expect(created.startedAt).toBe(
      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    )
    // From the 1st, as if typed into «Починаючи з»: a row for every Wednesday of the month.
    await rpc('finance.updateRegularIncome', {
      id: created.id,
      patch: { startedAt: new Date(y, m - 1, 1).getTime() }
    })
    await expect(rows).toHaveCount(wednesdays)
    await expect(rows.first()).toContainText('щотижня')

    // One Wednesday received: one income, the others still waiting.
    await rows
      .nth(1)
      .getByRole('checkbox', { name: /^Позначити .* отриманим$/ })
      .click()
    await expect.poll(otherUah).toBe(before + 1000)
    const listed = (await rpc('finance.regularIncomeMonth', { month })).filter(
      (r: { title: string }) => r.title === title
    )
    expect(listed.filter((r: { incomeId: string | null }) => r.incomeId)).toHaveLength(1)
    await expect(rows.nth(0).getByRole('checkbox')).not.toBeChecked()

    await rows
      .nth(1)
      .getByRole('checkbox', { name: /^Зняти позначку/ })
      .click()
    await expect.poll(otherUah).toBe(before)
  })
})

test.describe('фінанси: на життя', () => {
  test('ліміт «Здоров’я» → швидкий запис 300 → «Витрачено 300 з 2 000»; регулярний платіж не рахується', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const month = currentMonth()
    // The app is shared by the worker: start from no «Здоров’я» limit.
    for (const l of await rpc('finance.livingLimits'))
      if (l.category === 'health') await rpc('finance.removeLivingLimit', l.id)
    const spent = async (): Promise<number | undefined> =>
      (await rpc('finance.living', { month })).rows.find(
        (r: { category: string; currency: string }) =>
          r.category === 'health' && r.currency === 'UAH'
      )?.spent
    const pills = `Аптека ${uid()}`
    // A regular payment in the same category, paid: it must stay out of the limit.
    const sub = await rpc('finance.createSubscription', {
      title: `Страховка ${uid()}`,
      amount: 900,
      currency: 'UAH',
      category: 'health'
    })
    await rpc('finance.setSubscriptionPaid', { id: sub.id, month, paid: true })

    await go('/finance/expenses')
    const living = card(win, /^На життя за /)
    await living
      .getByRole('button', { name: /^(Задати|Додати) ліміт$/ })
      .first()
      .click()
    const dialog = win.getByRole('dialog', { name: 'Новий ліміт на життя' })
    await dialog.getByLabel('Категорія').click()
    await win.getByRole('option', { name: 'Здоров’я' }).click()
    await dialog.getByLabel('На місяць').fill('2000')
    await dialog.getByLabel('На місяць').blur()
    await dialog.getByRole('button', { name: 'Додати ліміт' }).click()
    await expect(win.getByText('Ліміт додано').first()).toBeVisible()
    await expect.poll(spent).toBe(0)

    // Quick entry: amount, the category, a name; Enter saves an ordinary expense.
    const quick = living.getByRole('form', { name: 'Записати витрату на життя' })
    await quick.getByLabel('Категорія').click()
    await win.getByRole('option', { name: 'Здоров’я' }).click()
    await quick.getByLabel('На що (необов’язково)').fill(pills)
    await quick.getByLabel('Сума').fill('300')
    await quick.getByLabel('Сума').press('Enter')
    await expect(win.getByText('Витрату записано').first()).toBeVisible()
    await expect.poll(spent).toBe(300)
    await expect(quick.getByLabel('Сума')).toHaveValue('')
    await expect(living).toContainText(/Витрачено 300,00\s?грн з 2[\s\u00a0\u202f]?000,00\s?грн/)
    await expect(win.getByRole('row').filter({ hasText: pills })).toBeVisible()

    await rpc('finance.removeSubscription', sub.id)
  })
})

test.describe('фінанси: довга таблиця регулярних доходів', () => {
  test('62 рядки за місяць: у DOM лише ті, що поруч з екраном; прокрутка, позначка в кінці й підсумок', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    // A past month: every day is due, so no row folds away and all of them are in the table (two daily incomes, 31 days).
    const month = '2025-03'
    const titles = [`Уроки А ${uid()}`, `Уроки Б ${uid()}`]
    const incomes = await Promise.all(
      titles.map((title) =>
        rpc('finance.createRegularIncome', { title, amount: 100, period: 'day' })
      )
    )
    const all = await rpc('finance.regularIncomeMonth', { month })
    const mine = all.filter((r) => titles.includes(r.title))
    expect(mine).toHaveLength(62)

    await go(`/finance/income?month=${month}`)
    const regular = card(win, /^Регулярні доходи на /)
    const body = regular.locator('tbody tr:has(td [role="checkbox"])')
    await expect(body.first()).toBeVisible()
    const shown = await body.count()
    expect(shown).toBeGreaterThan(0)
    expect(shown).toBeLessThan(62)
    // The sum of the whole month, not of the rows in the DOM.
    await expect(regular.locator('tfoot')).toContainText(/6[\s\u00a0\u202f]?200/)
    const firstText = await body.first().innerText()

    // Down to the end: the last day's rows are drawn, the first ones are not.
    await win.evaluate(() => {
      const sc = [
        ...document.querySelectorAll('[data-page-scroller], [data-slot="page-body"]')
      ].find(
        (e) =>
          e.scrollHeight > e.clientHeight + 5 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)
      )
      if (sc) sc.scrollTop = sc.scrollHeight
    })
    await expect.poll(async () => (await body.first().innerText()) !== firstText).toBe(true)
    expect(await body.count()).toBeLessThan(62)
    const last = body.last()
    await expect(last).toBeVisible()
    await last.getByRole('checkbox').click()
    const receivedRows = async (): Promise<string[]> =>
      (await rpc('finance.regularIncomeMonth', { month }))
        .filter((r) => titles.includes(r.title) && r.incomeId)
        .map((r) => r.key)
    await expect.poll(receivedRows).toEqual([`${month}-31`])

    await Promise.all(incomes.map((i) => rpc('finance.removeRegularIncome', i.id)))
  })
})
