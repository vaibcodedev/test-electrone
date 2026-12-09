import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, uid } from './fixtures'

/**
 * ШІ у фінпланах against a stub OpenAI-compatible server on this computer: the request is shown before anything goes,
 * the answer fills «Новий план» without creating it, a bad answer fills nothing, and «Пояснити розрахунок» shows the
 * model's words without links or pictures, naming the figure it made up.
 */

interface ChatRequest {
  messages: { role: string; content: string }[]
}

const addMonth = (month: string, n: number): string => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** A draft for the form, or an explanation with a link, a picture and one number of its own. */
function stubServer(seen: string[], draft: { amount: number }): Server {
  return createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      const data = JSON.parse(body) as ChatRequest
      const system = data.messages[0]?.content ?? ''
      const prompt = data.messages.at(-1)?.content ?? ''
      seen.push(prompt)
      let content: string
      if (system.includes('plan form')) {
        const start = /Перший місяць, якщо у фразі не сказано інакше: (\d{4}-\d{2})/.exec(
          prompt
        )![1]
        content = JSON.stringify({
          kind: 'save',
          title: 'Машина з фрази',
          amount: draft.amount,
          currency: 'UAH',
          startMonth: start,
          deadline: addMonth(start, 7),
          cushionMonths: null,
          debtOrder: 'deadline'
        })
      } else {
        content = [
          'План встигає: [деталі](https://example.com/leak?d=1) ![графік](https://example.com/p.png)',
          '',
          '- Різниця — 98 765 грн на місяць.'
        ].join('\n')
      }
      res.setHeader('content-type', 'application/json')
      res.end(
        JSON.stringify({
          model: 'stub',
          choices: [{ message: { content }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 40, completion_tokens: 10 }
        })
      )
    })
  })
}

test.describe('фінанси: ШІ у фінпланах', () => {
  test.afterEach(async ({ vault }) => {
    await vault.rpc('ai.setConfig', {
      enabled: false,
      preset: 'gemini',
      baseUrl: '',
      model: '',
      dailyLimit: 100
    })
  })

  test('фраза → поля форми лише після «Надіслати»; пояснення без посилань і з позначеним власним числом', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    await rpc('plans.setAssumptions', {
      incomeMode: 'own',
      incomeOwn: 10_000_000,
      margin: 0,
      inHand: [],
      rates: ['USD', 'EUR', 'PLN', 'GBP'].map((currency) => ({ currency, sell: 40, buy: 41 }))
    })
    const seen: string[] = []
    const draft = { amount: 200000 }
    const server = stubServer(seen, draft)
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    try {
      // Off: the form has no AI field at all.
      await go('/finance/plans')
      await win
        .locator('[data-slot="page-header"]')
        .getByRole('button', { name: 'Новий план' })
        .click()
      let dialog = win.getByRole('dialog', { name: 'Новий план' })
      await expect(dialog.getByLabel('Назва')).toBeVisible()
      await expect(dialog.getByLabel('Заповнити з фрази')).toHaveCount(0)
      await dialog.getByRole('button', { name: 'Скасувати' }).click()
      await expect(dialog).toBeHidden()

      const { port } = server.address() as AddressInfo
      await rpc('ai.setConfig', {
        enabled: true,
        preset: 'custom',
        baseUrl: `http://127.0.0.1:${port}/v1`,
        model: 'stub'
      })
      await win.reload()
      await go('/finance/plans')
      await win
        .locator('[data-slot="page-header"]')
        .getByRole('button', { name: 'Новий план' })
        .click()
      dialog = win.getByRole('dialog', { name: 'Новий план' })
      const phrase = `відкласти 200 тисяч за 8 місяців ${uid()}`
      await dialog.getByLabel('Заповнити з фрази').fill(phrase)
      // Enter asks AI, it doesn't submit the plan.
      await dialog.getByLabel('Заповнити з фрази').press('Enter')
      const send = win.getByRole('dialog', { name: 'Заповнити план з фрази' })
      await expect(send.getByLabel('Що буде надіслано')).toContainText(phrase)
      expect(seen).toEqual([])
      await send.getByRole('button', { name: 'Надіслати' }).click()
      await expect(send).toBeHidden()
      expect(seen).toHaveLength(1)
      expect(seen[0]).toContain(phrase)
      await expect(dialog.getByLabel('Назва')).toHaveValue('Машина з фрази')
      await expect(dialog.getByLabel('Сума', { exact: true })).toHaveValue('200000')
      await expect(dialog.getByText('Поля заповнено з фрази')).toBeVisible()
      // Nothing is created until «Створити план».
      const titles = async (): Promise<string[]> =>
        ((await rpc('plans.list', {})) as { title: string }[]).map((p) => p.title)
      expect(await titles()).not.toContain('Машина з фрази')

      // A bad answer (a sum past the limit) fills nothing and says so.
      draft.amount = 1e12
      await dialog.getByLabel('Заповнити з фрази').fill(`подушка ${uid()}`)
      await dialog.getByRole('button', { name: 'Заповнити' }).click()
      await send.getByRole('button', { name: 'Надіслати' }).click()
      await expect(dialog.getByRole('alert')).toContainText('Нічого не заповнено')
      await expect(dialog.getByLabel('Сума', { exact: true })).toHaveValue('200000')

      const title = `Машина ${uid()}`
      await dialog.getByLabel('Назва').fill(title)
      await dialog.getByRole('button', { name: 'Створити план' }).click()
      await expect(dialog).toBeHidden()
      await expect.poll(titles).toContain(title)

      // «Пояснити розрахунок»: the request is shown first and carries no title.
      const pane = win.locator('[data-detail-mode]')
      await expect(pane.locator('[data-plan-verdict="fits"]')).toBeVisible()
      const explain = pane.locator('[data-plan-explain]')
      await explain.getByRole('button', { name: 'Пояснити розрахунок' }).click()
      const ask = win.getByRole('dialog', { name: 'Пояснити розрахунок' })
      await expect(ask.getByLabel('Що буде надіслано')).toContainText('Доступно цьому плану')
      await expect(ask.getByLabel('Що буде надіслано')).not.toContainText(title)
      await ask.getByRole('button', { name: 'Надіслати' }).click()
      await expect(ask).toBeHidden()
      expect(seen.at(-1)).not.toContain(title)
      await expect(explain.getByText('План встигає')).toBeVisible()
      // The model's link and picture never navigate or load: no href, no img — each asks first, showing the address.
      await expect(explain.getByRole('button', { name: 'деталі' })).toBeVisible()
      await expect(explain.getByText('Зображення «графік» з example.com')).toBeVisible()
      await expect(explain.locator('[href], img, [src]')).toHaveCount(0)
      await expect(explain.locator('[data-untrusted-link]')).toHaveCount(2)
      await expect(explain.getByRole('note')).toContainText('98 765')
    } finally {
      server.close()
    }
  })
})
