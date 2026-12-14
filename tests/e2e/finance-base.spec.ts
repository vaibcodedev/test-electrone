import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { launchVault, type Vault } from './fixtures'

/**
 * Sums of several currencies on «Фінанси › Огляд» as one number in the base currency, each amount at the rate of its
 * day. Automated runs answer the NBU's rate of any past day from a pretend bank (USD 41,5): not a single real request.
 * Own launch: the rates it keeps would reach every later finance spec of the run.
 * `MC_SHOTS` — a folder to keep screenshots of the overview in both themes (looked at by eye, never compared).
 */
test.describe.configure({ mode: 'serial' })

let userData = ''
let vault: Vault

test.beforeAll(async () => {
  userData = mkdtempSync(join(tmpdir(), 'vault-e2e-base-'))
  vault = await launchVault({ userData })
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

test('8 000 ₴ in and 5 $ out: profit is 7 792,50 ₴ at the rate of that day, the breakdown on hover', async () => {
  test.setTimeout(90_000)
  const { win, go, rpc } = vault
  // A past month: its rate is the NBU's of that date (the pretend one: 41,5 ₴/$).
  const now = new Date()
  const day = new Date(now.getFullYear(), now.getMonth() - 2, 12, 12)
  const month = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}`
  await rpc('finance.createIncome', {
    title: 'Зарплата',
    amount: 8000,
    currency: 'UAH',
    at: day.getTime()
  })
  await rpc('finance.createExpense', {
    title: 'Хостинг',
    amount: 5,
    currency: 'USD',
    category: 'software',
    at: day.getTime()
  })
  await go(`/finance?month=${month}`)
  const profit = win.locator('[data-slot="card"]', { hasText: 'Прибуток' }).first()
  // The background run keeps the day's rate and fixes it on the expense: the tile counts again by itself.
  await expect(profit).toContainText(/≈\s7\s792,50/, { timeout: 20_000 })
  await expect(profit).not.toContainText('USD')
  const spent = win.locator('[data-slot="card"]', { hasText: 'Витрати' }).first()
  await expect(spent).toContainText(/207,50/)

  await profit.locator('[data-base-money]').focus()
  const tip = win.getByRole('tooltip')
  await expect(tip).toContainText('Кожна сума — за курсом на день операції.')
  await expect(tip).toContainText(/-5,00\sUSD ≈ -207,50/)

  const shots = process.env.MC_SHOTS
  if (shots) {
    await win.screenshot({ path: join(shots, 'overview-light.png') })
    await rpc('settings.update', { theme: 'dark' })
    await win.waitForTimeout(400)
    await win.screenshot({ path: join(shots, 'overview-dark.png') })
    await go(`/finance/expenses?month=${month}`)
    await win.waitForTimeout(600)
    await win.screenshot({ path: join(shots, 'expenses-dark.png') })
    await rpc('settings.update', { theme: 'light' })
  }

  // The expense in its table: its hryvnias and the rate of its day.
  await go(`/finance/expenses?month=${month}`)
  const row = win.getByRole('row', { name: /Хостинг/ })
  await expect(row).toContainText('≈ 207,5')
})
