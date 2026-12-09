import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * «Налаштування → Telegram». Automated runs talk to a pretend Telegram (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META in an
 * unpackaged build): getMe answers «vault_test_bot», a token with the id 401 is «revoked», and polling never
 * starts — not a single request leaves the computer.
 */

const card = (win: Page): Locator => win.locator('#telegram')
const SECRET = 'AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw'

// One app serves every spec of the run: no bot is left behind for the others.
test.afterEach(async ({ vault }) => {
  await vault.rpc('telegram.removeToken')
})

test('token → pairing code → removed; the token never comes back to the window', async ({
  vault
}) => {
  const { win, go } = vault
  await go('/settings#telegram')
  const tg = card(win)
  await expect(tg.getByRole('button', { name: /@BotFather/ })).toBeVisible()
  const field = tg.getByLabel('Токен бота')
  const save = tg.getByRole('button', { name: 'Зберегти' })

  // The format is checked here; a token Telegram refuses — by main, the reason under the field.
  await field.fill('not-a-token')
  await save.click()
  await expect(tg.getByText(/Не схоже на токен бота/)).toBeVisible()
  await field.fill(`401:${SECRET}`)
  await save.click()
  await expect(tg.getByText(/Telegram не впізнав токен/)).toBeVisible()

  // «Показати» turns the password field into text and back.
  await tg.getByRole('button', { name: 'Показати токен' }).click()
  await expect(field).toHaveAttribute('type', 'text')
  await tg.getByRole('button', { name: 'Сховати токен' }).click()
  await expect(field).toHaveAttribute('type', 'password')

  await field.fill(`123456:${SECRET}`)
  await save.click()
  await expect(tg.getByText('Бот @vault_test_bot')).toBeVisible()
  expect(await win.content()).not.toContain(SECRET)
  const status = (await vault.rpc('telegram.status')) as Record<string, unknown>
  expect(status).toMatchObject({ hasToken: true, paired: false, botUsername: 'vault_test_bot' })
  // Automated runs never poll.
  expect(status.state).toBe('off')
  expect(JSON.stringify(status)).not.toContain(SECRET)

  await tg.getByRole('button', { name: 'Отримати код' }).click()
  const pairing = tg.getByTestId('telegram-pairing')
  await expect(pairing.getByText(/^\d{3} \d{3}$/)).toBeVisible()
  await expect(pairing.getByText(/\/start \d{6}/)).toBeVisible()
  await expect(pairing.getByText(/Код діє ще \d+:\d{2}/)).toBeVisible()
  await expect(pairing.getByRole('button', { name: 'Відкрити бота' })).toBeVisible()

  await tg.getByRole('button', { name: 'Видалити' }).click()
  await win.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click()
  await expect(field).toBeVisible()
  expect(await vault.rpc('telegram.status')).toMatchObject({ hasToken: false, pairing: null })
})
