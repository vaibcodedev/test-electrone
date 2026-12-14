import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { launchVault, type Vault } from './fixtures'

/**
 * «Налаштування → Курси валют». Automated runs ask a pretend bank (VAULT_NO_NOTIFY in an unpackaged build: USD 41,2 /
 * 41,6 from «monobank») and only on «Оновити зараз» — not a single real request, no schedule. Own launch, not the shared
 * worker app: the rates it takes would reach every later plan of the run.
 */
test.describe.configure({ mode: 'serial' })

let userData = ''
let vault: Vault

test.beforeAll(async () => {
  userData = mkdtempSync(join(tmpdir(), 'vault-e2e-rates-'))
  vault = await launchVault({ userData })
  // A free hotkey and port: the shared worker app or the installed Vault may hold the defaults.
  for (const key of ['F12', 'F11', 'F10', 'F9']) {
    const r = await vault.rpcRaw('settings.update', {
      capturePort: 47300 + Math.floor(Math.random() * 500),
      quickAddShortcut: `CommandOrControl+Alt+Shift+${key}`
    })
    if (r.ok) break
  }
})

test.afterAll(async () => {
  await vault?.app.close().catch(() => undefined)
  rmSync(userData, { recursive: true, force: true, maxRetries: 3 })
})

test('«Оновити зараз» shows the rates and their source; plans and a withdrawal count with them', async () => {
  test.setTimeout(90_000)
  const { win, go, rpc } = vault
  await go('/settings#rates')
  const card = win.locator('#rates')
  const toggle = card.getByRole('switch', { name: 'Підтягувати курси автоматично' })
  await expect(toggle).toBeChecked()
  await expect(card.getByText('Курсів ще немає', { exact: false })).toBeVisible()

  await card.getByRole('button', { name: 'Оновити зараз' }).click()
  await expect(win.getByText('Курси оновлено').first()).toBeVisible()
  const usd = card.locator('tr[data-rate="USD"]')
  await expect(usd).toContainText('41,2')
  await expect(usd).toContainText('41,6')
  await expect(usd).toContainText(/monobank, оновлено сьогодні о \d{2}:\d{2}/)
  await expect(card.locator('tr[data-rate="GBP"]')).toContainText('52,8')

  // A dollar plan needs no typed rate now: the bank's selling and buying ones, named under the fields.
  await rpc('plans.setAssumptions', { incomeMode: 'own', incomeOwn: 100000 })
  const month = new Date()
  const ym = (k: number): string => {
    const d = new Date(month.getFullYear(), month.getMonth() + k, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }
  const plan = await rpc('plans.create', {
    title: 'Ноутбук',
    kind: 'save',
    amount: 1000,
    currency: 'USD',
    startMonth: ym(1),
    deadline: ym(8)
  })
  await go(`/finance/plans?open=${plan.id}`)
  const rates = win.locator('li[data-rate="USD"]')
  await expect(rates).toBeVisible()
  await expect(rates.getByLabel('Продаж USD')).toHaveValue('41,2')
  await expect(rates.getByLabel('Купівля USD')).toHaveValue('41,6')
  await expect(rates.getByText(/monobank, оновлено/).first()).toBeVisible()

  // A typed rate wins until «Скинути до автоматичного».
  await rates.getByLabel('Продаж USD').fill('40')
  await rates.getByLabel('Продаж USD').blur()
  await expect(rates.getByText('Ваш курс')).toBeVisible()
  await rates.getByRole('button', { name: 'Скинути до автоматичного' }).click()
  await expect(rates.getByLabel('Продаж USD')).toHaveValue('41,2')
  await expect(rates.getByRole('button', { name: 'Скинути до автоматичного' })).toBeHidden()

  // No earlier withdrawal of the pair: the new one starts from the bank's rate.
  await go('/finance/withdrawals')
  await win
    .locator('[data-slot="page-header"]')
    .getByRole('button', { name: 'Додати виплату' })
    .click()
  const dialog = win.getByRole('dialog', { name: 'Нова виплата' })
  await expect(dialog.getByLabel(/^Курс: 1 USD/)).toHaveValue('41,2')
  await expect(dialog.getByText(/Курс monobank/)).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  // Switched off: no bank rate anywhere, «Оновити зараз» says why it is off.
  await go('/settings#rates')
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await expect(card.locator('[data-rates-table]')).toBeHidden()
  await expect(card.getByRole('button', { name: 'Оновити зараз' })).toBeDisabled()
  expect((await rpc('rates.state')).rates).toEqual([])
  expect((await rpc('plans.context')).autoRates).toEqual([])
  expect(vault.errors).toEqual([])
})
