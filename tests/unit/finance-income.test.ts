/**
 * Finance stage 1: other income (one-off, regular «Отримано» per month), month totals that add it without touching
 * platform balances, and «На життя» limits that ignore expenses created by regular payments.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { FinanceModule, monthKey } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { incomes, platforms } from '@main/db/schema'
import { livingRows, type LivingLimit } from '@shared/domain/finance'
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

    await api.setRegularIncomeReceived({ id: salary.id, key: MONTH, received: true })
    await api.setRegularIncomeReceived({
      id: salary.id,
      key: MONTH,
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

    await api.setRegularIncomeReceived({ id: salary.id, key: MONTH, received: false })
    expect(await api.incomes({ from: 0, to: Date.now() * 2 })).toEqual([])
  })

  it('a received income moved to another month belongs to its month: no second record, no deleting the other', async () => {
    const api = fin.api()
    const salary = await api.createRegularIncome({ title: 'Зарплата', amount: 30000, day: 28 })
    await api.setRegularIncomeReceived({ id: salary.id, key: '2026-03', received: true })
    await api.setRegularIncomeReceived({ id: salary.id, key: '2026-04', received: true })
    const march = (await api.regularIncomeMonth({ month: '2026-03' }))[0]
    // Paid late: the March salary arrived on April 2.
    await api.updateIncome({
      id: march.incomeId!,
      patch: { at: new Date(2026, 3, 2, 12).getTime() }
    })

    // March still has it received (no second record on another mark); the date is shown.
    const again = (await api.regularIncomeMonth({ month: '2026-03' }))[0]
    expect(again.incomeId).toBe(march.incomeId)
    expect(new Date(again.receivedAt!).getMonth()).toBe(3)
    await api.setRegularIncomeReceived({ id: salary.id, key: '2026-03', received: true })
    expect(v.db.orm.select().from(incomes).all()).toHaveLength(2)
    expect((await api.month({ month: '2026-03' })).regularIncomeReceived).toBe(1)
    // Money goes by the real date: April holds both payments.
    expect((await api.month({ month: '2026-03' })).otherIncome).toEqual({})
    expect((await api.month({ month: '2026-04' })).otherIncome).toEqual({ UAH: 60000 })

    // Unmarking April removes April's record only, not the March one dated in April.
    await api.setRegularIncomeReceived({ id: salary.id, key: '2026-04', received: false })
    const left = v.db.orm.select().from(incomes).all()
    expect(left.map((i) => i.id)).toEqual([march.incomeId])
    expect((await api.regularIncomeMonth({ month: '2026-03' }))[0].incomeId).toBe(march.incomeId)
  })

  it('«Отримано іншою сумою» on a received income keeps its edited title, note, kind and currency', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({ title: 'Аванс', amount: 10000, day: 15 })
    await api.setRegularIncomeReceived({ id: r.id, key: MONTH, received: true })
    const got = (await api.regularIncomeMonth({ month: MONTH }))[0]
    await api.updateIncome({
      id: got.incomeId!,
      patch: {
        title: 'Аванс (готівкою)',
        note: 'віддали в конверті',
        kind: 'side',
        currency: 'USD'
      }
    })
    await api.setRegularIncomeReceived({ id: r.id, key: MONTH, received: true, amount: 250 })
    const [row] = v.db.orm.select().from(incomes).all()
    expect(row).toMatchObject({
      id: got.incomeId,
      title: 'Аванс (готівкою)',
      note: 'віддали в конверті',
      kind: 'side',
      currency: 'USD',
      amount: 250
    })
    // The card reads the record's own currency, not the template's.
    const shown = (await api.regularIncomeMonth({ month: MONTH }))[0]
    expect(shown).toMatchObject({ receivedAmount: 250, receivedCurrency: 'USD', currency: 'UAH' })
  })

  it('«Оплачено іншою сумою» on a paid regular payment keeps the edited expense', async () => {
    const api = fin.api()
    const sub = await api.createSubscription({ title: 'Хостинг', amount: 10, billingDay: 3 })
    await api.setSubscriptionPaid({ id: sub.id, month: MONTH, paid: true })
    const paid = (await api.subscriptionMonth({ month: MONTH }))[0]
    await api.updateExpense({
      id: paid.expenseId!,
      patch: { note: 'рахунок №42', title: 'Хостинг (березень)' }
    })
    await api.setSubscriptionPaid({ id: sub.id, month: MONTH, paid: true, amount: 12 })
    const [e] = await api.expenses({ from: 0, to: Date.now() * 2 })
    expect(e).toMatchObject({
      id: paid.expenseId,
      note: 'рахунок №42',
      title: 'Хостинг (березень)',
      amount: 12
    })
  })

  it('removing the template keeps received history', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({ title: 'Стипендія', amount: 2000, day: 31 })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-02', received: true })
    await api.removeRegularIncome(r.id)
    const left = v.db.orm.select().from(incomes).all()
    expect(left).toHaveLength(1)
    // Clamped to the last day of February.
    expect(new Date(left[0].at).getDate()).toBe(28)
    expect(await api.regularIncomeMonth({ month: '2026-02' })).toEqual([])
    expect((await api.month({ month: '2026-02' })).otherIncome).toEqual({ UAH: 2000 })
  })

  it('is not expected before its start day, nor when switched off; received while on stays listed', async () => {
    const api = fin.api()
    const start = new Date(2026, 2, 20, 9).getTime()
    const early = await api.createRegularIncome({
      title: 'Рання',
      amount: 1,
      day: 5,
      startedAt: start
    })
    const late = await api.createRegularIncome({
      title: 'Пізня',
      amount: 1,
      day: 20,
      startedAt: start
    })
    const titles = async (month: string): Promise<string[]> =>
      (await api.regularIncomeMonth({ month })).map((r) => r.title)
    expect(await titles(MONTH)).toEqual(['Пізня'])
    expect(await titles('2026-04')).toEqual(['Рання', 'Пізня'])
    await api.setRegularIncomeReceived({ id: late.id, key: MONTH, received: true })
    await api.updateRegularIncome({ id: late.id, patch: { active: false } })
    await api.updateRegularIncome({ id: early.id, patch: { active: false } })
    // Switched off: nothing expected, but the mark made while it was on can still be undone.
    expect(await titles(MONTH)).toEqual(['Пізня'])
    expect(await titles('2026-04')).toEqual([])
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

  it('no limits on «Конекти» (no expense rows) or «Підписки» (regular payments never count)', async () => {
    const api = fin.api()
    await expect(
      api.createLivingLimit({ category: 'connects' as never, amount: 100 })
    ).rejects.toThrow()
    await expect(
      api.createLivingLimit({ category: 'subscription' as never, amount: 100 })
    ).rejects.toThrow()
    const t = await api.createLivingLimit({ category: 'transport', amount: 100 })
    await expect(
      api.updateLivingLimit({ id: t.id, patch: { category: 'connects' as never } })
    ).rejects.toThrow()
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

describe('migration 0014: the month of incomes received before it', () => {
  it('fills regular_month from the local date of old received incomes, leaves one-off ones empty', async () => {
    v.db.close()
    const file = join(v.dir, 'vault.db')
    for (const f of [file, `${file}-wal`, `${file}-shm`]) rmSync(f, { force: true })
    const old = join(v.dir, 'old-migrations')
    cpSync(resolve('src/main/db/migrations'), old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0014')
    writeFileSync(journalFile, JSON.stringify(journal))
    const before = new DbContext(file, old)
    before.open()
    // Mid-month: SQLite's 'localtime' follows the OS zone, while this suite pins TZ=Europe/Kyiv for Node only
    // (in the app both are the OS zone).
    const at = new Date(2026, 3, 15, 12).getTime()
    const ins = before.sqlite.prepare(
      'INSERT INTO incomes (id, title, amount, at, regular_id, created_at, updated_at) VALUES (?, ?, 1, ?, ?, 1, 1)'
    )
    ins.run('r', 'Зарплата', at, 'reg')
    ins.run('o', 'Подарунок', at, null)
    before.close()
    v.db.open()
    const rows = v.db.orm.select().from(incomes).all()
    expect(Object.fromEntries(rows.map((r) => [r.id, r.regularMonth]))).toEqual({
      r: monthKey(at),
      o: null
    })
  })
})
