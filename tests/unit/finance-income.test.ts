/**
 * Finance stage 1: other income (one-off, regular «Отримано» per month), month totals that add it without touching
 * platform balances, and «На життя» limits that ignore expenses created by regular payments.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule, monthKey } from '@main/modules/finance'
import { FreelanceModule } from '@main/modules/freelance'
import { incomes, platforms } from '@main/db/schema'
import { livingRows, regularIncomeExpected, type LivingLimit } from '@shared/domain/finance'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let fin: FinanceModule
beforeEach(() => {
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
})
afterEach(() => v.close())

const MONTH = '2026-03'
const midMarch = new Date(2026, 2, 15, 12).getTime()

describe('regular income', () => {
  it('«Отримано» twice makes one income; the amount can differ; unmarking removes it', async () => {
    const api = fin.api()
    const salary = await api.createRegularIncome({ title: 'Зарплата', amount: 30000, day: 5 })
    expect(salary.currency).toBe('UAH')
    const [row] = await api.regularIncomeMonth({ month: MONTH })
    expect(row).toMatchObject({ id: salary.id, incomeId: null, receivedAmount: null })
    expect(new Date(row.dueAt).getDate()).toBe(5)

    await api.setRegularIncomeReceived({ id: salary.id, month: MONTH, received: true })
    await api.setRegularIncomeReceived({
      id: salary.id,
      month: MONTH,
      received: true,
      amount: 31000
    })
    const list = await api.incomes({
      from: new Date(2026, 2, 1).getTime(),
      to: new Date(2026, 3, 1).getTime() - 1
    })
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ amount: 31000, regularId: salary.id, kind: 'salary' })
    expect((await api.regularIncomeMonth({ month: MONTH }))[0].receivedAmount).toBe(31000)
    expect((await api.month({ month: MONTH })).regularIncomeReceived).toBe(1)

    await api.setRegularIncomeReceived({ id: salary.id, month: MONTH, received: false })
    expect(await api.incomes({ from: 0, to: Date.now() * 2 })).toEqual([])
  })

  it('removing the template keeps received history', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({ title: 'Стипендія', amount: 2000, day: 31 })
    await api.setRegularIncomeReceived({ id: r.id, month: '2026-02', received: true })
    await api.removeRegularIncome(r.id)
    const left = v.db.orm.select().from(incomes).all()
    expect(left).toHaveLength(1)
    // Clamped to the last day of February.
    expect(new Date(left[0].at).getDate()).toBe(28)
    expect(await api.regularIncomeMonth({ month: '2026-02' })).toEqual([])
    expect((await api.month({ month: '2026-02' })).otherIncome).toEqual({ UAH: 2000 })
  })

  it('is not expected before its start day, nor when switched off', () => {
    const start = new Date(2026, 2, 20, 9).getTime()
    expect(regularIncomeExpected({ active: true, startedAt: start, day: 5 }, MONTH, false)).toBe(
      false
    )
    expect(regularIncomeExpected({ active: true, startedAt: start, day: 20 }, MONTH, false)).toBe(
      true
    )
    expect(
      regularIncomeExpected({ active: true, startedAt: start, day: 5 }, '2026-04', false)
    ).toBe(true)
    expect(regularIncomeExpected({ active: false, startedAt: null, day: 5 }, MONTH, false)).toBe(
      false
    )
    // Received while it was on: still listed, so the mark can be undone.
    expect(regularIncomeExpected({ active: false, startedAt: null, day: 5 }, MONTH, true)).toBe(
      true
    )
  })
})

describe('month totals with other income', () => {
  it('adds other income to totals and profit, but platform balances stay contract-only', async () => {
    const api = fin.api()
    const ts = Date.now()
    v.db.orm
      .insert(platforms)
      .values({
        id: 'up',
        name: 'Upwork',
        kind: 'upwork',
        currency: 'USD',
        defaultFeePercent: 10,
        createdAt: ts,
        updatedAt: ts
      })
      .run()
    const project = await v.api.projects.create({ title: 'Сайт' })
    await v.crm.projectsApi().update({ id: project.id, patch: { platformId: 'up' } })
    await v.crm
      .paymentsApi()
      .create({ projectId: project.id, amount: 1000, status: 'paid', paidAt: midMarch })
    await api.createIncome({
      title: 'Подарунок',
      amount: 50,
      currency: 'USD',
      kind: 'gift',
      at: midMarch
    })
    await api.createIncome({ title: 'Продаж', amount: 4000, kind: 'sale', at: midMarch })

    const r = await api.month({ month: MONTH })
    expect(r.net).toEqual({ USD: 900 })
    expect(r.otherIncome).toEqual({ USD: 50, UAH: 4000 })
    expect(r.incomeTotal).toEqual({ USD: 950, UAH: 4000 })
    expect(r.profit).toEqual({ USD: 950, UAH: 4000 })

    const ov = await api.overview({ month: MONTH })
    const m = ov.months.find((x) => x.month === MONTH)!
    expect(m.net).toEqual({ USD: 900 })
    expect(m.income).toEqual({ USD: 950, UAH: 4000 })
    expect(ov.platformBalances.find((b) => b.platformId === 'up')?.balance).toBe(900)
  })
})

describe('«На життя»', () => {
  it('counts only purchases, not expenses made by regular payments; other currencies apart', async () => {
    const api = fin.api()
    await api.createLivingLimit({ category: 'housing', amount: 20000 })
    await api.createLivingLimit({ category: 'groceries', amount: 8000 })
    await expect(api.createLivingLimit({ category: 'groceries', amount: 1 })).rejects.toThrow(
      /вже є ліміт/
    )
    const rent = await api.createSubscription({
      title: 'Оренда',
      amount: 15000,
      currency: 'UAH',
      category: 'housing'
    })
    expect(rent.essential).toBe(true)
    await api.setSubscriptionPaid({ id: rent.id, month: monthKey(midMarch), paid: true })
    await api.createExpense({
      title: 'Ремонт крана',
      amount: 700,
      currency: 'UAH',
      category: 'housing',
      at: midMarch
    })
    await api.createExpense({
      title: 'Сільпо',
      amount: 9000,
      currency: 'UAH',
      category: 'groceries',
      at: midMarch
    })
    await api.createExpense({
      title: 'Lidl',
      amount: 30,
      currency: 'EUR',
      category: 'groceries',
      at: midMarch
    })

    const living = await api.living({ month: MONTH })
    const by = Object.fromEntries(living.rows.map((r) => [r.category, r]))
    expect(by.housing).toMatchObject({ spent: 700, limit: 20000, otherCurrencies: {} })
    expect(by.groceries).toMatchObject({ spent: 9000, limit: 8000, otherCurrencies: { EUR: 30 } })
    expect(living.budget).toEqual({ UAH: 28000 })
    expect(living.spent).toEqual({ UAH: 9700 })
  })

  it('a category limited in two currencies keeps each currency on its own row', () => {
    const limit = (id: string, currency: 'UAH' | 'USD'): LivingLimit => ({
      id,
      category: 'fun',
      currency,
      amount: 100,
      createdAt: 0,
      updatedAt: 0
    })
    const rows = livingRows(
      [limit('a', 'UAH'), limit('b', 'USD')],
      [
        { category: 'fun', currency: 'USD', amount: 20, subscriptionId: null },
        { category: 'fun', currency: 'EUR', amount: 5, subscriptionId: null }
      ]
    )
    expect(rows.map((r) => [r.currency, r.spent, r.otherCurrencies])).toEqual([
      ['UAH', 0, { EUR: 5 }],
      ['USD', 20, {}]
    ])
  })

  it('editing a limit into an existing category+currency is refused', async () => {
    const api = fin.api()
    await api.createLivingLimit({ category: 'fun', amount: 1000 })
    const t = await api.createLivingLimit({ category: 'transport', amount: 500 })
    await expect(api.updateLivingLimit({ id: t.id, patch: { category: 'fun' } })).rejects.toThrow()
    const ok = await api.updateLivingLimit({ id: t.id, patch: { amount: 900 } })
    expect(ok).toMatchObject({ category: 'transport', amount: 900 })
    await api.removeLivingLimit(t.id)
    expect(await api.livingLimits()).toHaveLength(1)
  })
})
