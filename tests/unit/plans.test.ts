/**
 * Фінплани in the real backend: what the engine is handed (a regular income never inside the median, other spending
 * without what a regular payment, a limit or a debt already covers), the shared assumptions, the plan rules, the
 * priority order, the trash and the AI privacy.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/modules/finance'
import { FreelanceModule } from '@main/modules/freelance'
import { addMonths, monthOf, type PlanInput } from '@shared/domain/plans'
import { forecastPlans } from '@shared/domain/plan-engine'
import { isAiPrivate } from '@shared/entity-types'
import { APP_SECTIONS } from '@shared/app-map'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let fin: FinanceModule
beforeEach(() => {
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
  v.registry.register(fin.debts.descriptor)
  v.registry.register(fin.plans.descriptor)
})
afterEach(() => v.close())

const thisMonth = monthOf(Date.now())
/** Noon of the 15th, `k` months ago. */
const ago = (k: number): number => {
  const [y, m] = addMonths(thisMonth, -k).split('-').map(Number)
  return new Date(y, m - 1, 15, 12).getTime()
}
const plan = (p: Partial<PlanInput> = {}): PlanInput => ({
  title: 'Машина',
  amount: 200000,
  startMonth: addMonths(thisMonth, 1),
  deadline: addMonths(thisMonth, 8),
  ...p
})

describe('plans: what the engine is handed', () => {
  it('a regular income is never counted again inside the median; one-off income is', async () => {
    const fa = fin.api()
    const salary = await fa.createRegularIncome({
      title: 'Зарплата',
      amount: 40000,
      day: 5,
      startedAt: ago(6)
    })
    for (let k = 1; k <= 4; k++)
      await fa.setRegularIncomeReceived({
        id: salary.id,
        month: addMonths(thisMonth, -k),
        received: true
      })
    await fa.createIncome({ title: 'Продаж', amount: 5000, at: ago(2) })
    const ctx = await fin.plans.api().context()
    // Full months only, since the first income (the salary of 4 months ago).
    expect(ctx.incomeHistory.map((h) => h.month)).toEqual(
      [4, 3, 2, 1].map((k) => addMonths(thisMonth, -k))
    )
    expect(ctx.incomeHistory.map((h) => h.oneOff.UAH ?? 0)).toEqual([0, 0, 5000, 0])
    expect(ctx.regularIncomes.map((r) => r.amount)).toEqual([40000])
    // Median of 0, 0, 5 000, 0 is 0: the forecast is the salary alone.
    await fin.plans.api().setAssumptions({ incomeMode: 'median' })
    const f = forecastPlans({ ...(await fin.plans.api().context()), plans: [] })
    expect(f.income.other).toEqual({})
    expect(f.months[1].income).toBe(40000)
  })

  it('other spending leaves out regular payments, limited categories and debt interest', async () => {
    const fa = fin.api()
    const sub = await fa.createSubscription({
      title: 'Оренда',
      amount: 15000,
      currency: 'UAH',
      category: 'housing'
    })
    await fa.createLivingLimit({ category: 'groceries', amount: 8000 })
    for (const k of [1, 2, 3]) {
      await fa.setSubscriptionPaid({ id: sub.id, month: addMonths(thisMonth, -k), paid: true })
      await fa.createExpense({
        title: 'Сільпо',
        amount: 9000,
        currency: 'UAH',
        category: 'groceries',
        at: ago(k)
      })
      await fa.createExpense({
        title: 'Миша',
        amount: 1000,
        currency: 'UAH',
        category: 'hardware',
        at: ago(k)
      })
    }
    const debts = fin.debts.api()
    const card = await debts.create({
      title: 'Картка',
      kind: 'card',
      startBalance: 10000,
      startAt: ago(4)
    })
    await debts.addEntry({ debtId: card.id, kind: 'interest', at: ago(1), amount: 300 })
    const ctx = await fin.plans.api().context()
    expect(ctx.otherHistory.at(-1)!.spent).toEqual([
      { category: 'hardware', currency: 'UAH', amount: 1000 }
    ])
    expect(ctx.livingHistory.map((h) => h.spent)).toEqual(
      [1, 2, 3].map(() => [{ category: 'groceries', currency: 'UAH', amount: 9000 }])
    )
    expect(ctx.regularPayments.map((s) => s.amount)).toEqual([15000])
    expect(ctx.debts.map((d) => d.title)).toEqual(['Картка'])
    const f = forecastPlans(ctx)
    expect(f.other.suggestions).toMatchObject([{ currency: 'UAH', typical: 1000 }])
    expect(f.living.suggestions).toMatchObject([{ typical: 9000, suggested: 9000 }])
  })

  it('a client-paid regular payment is not mine; money owed to me is listed apart', async () => {
    const fa = fin.api()
    await fa.createSubscription({ title: 'Сервер клієнта', amount: 20, ownExpense: false })
    await fin.debts
      .api()
      .create({ title: 'Олег', direction: 'owed', startBalance: 3000, startAt: ago(1) })
    const ctx = await fin.plans.api().context()
    expect(ctx.regularPayments).toEqual([])
    expect(ctx.debts).toEqual([])
    expect(ctx.owed.map((o) => o.balance)).toEqual([3000])
  })

  it('the selling rate defaults to the latest withdrawal into the base currency, with its fee share', async () => {
    const fa = fin.api()
    await fa.createWithdrawal({
      amount: 1000,
      fee: 20,
      currency: 'USD',
      rate: 40,
      receivedCurrency: 'UAH',
      at: ago(2)
    })
    await fa.createWithdrawal({
      amount: 1000,
      fee: 10,
      currency: 'USD',
      rate: 41.2,
      receivedCurrency: 'UAH',
      at: ago(1)
    })
    const ctx = await fin.plans.api().context()
    expect(ctx.lastRates).toMatchObject([{ currency: 'USD', rate: 41.2 }])
    expect(ctx.withdrawalFees).toEqual([{ currency: 'USD', share: 0.015 }])
  })
})

describe('plans: records and assumptions', () => {
  it('the assumptions merge, keep one rate per currency and never a rate of the base one', async () => {
    const api = fin.plans.api()
    expect((await api.assumptions()).incomeMode).toBe('median')
    await api.setAssumptions({ margin: 2000, rates: [{ currency: 'USD', sell: 41, buy: null }] })
    const s = await api.setAssumptions({
      incomeMode: 'own',
      incomeOwn: 60000,
      rates: [
        { currency: 'USD', sell: 41, buy: 42 },
        { currency: 'UAH', sell: 1, buy: 1 }
      ]
    })
    expect(s).toMatchObject({ margin: 2000, incomeMode: 'own', incomeOwn: 60000 })
    expect(s.rates).toEqual([{ currency: 'USD', sell: 41, buy: 42 }])
  })

  it('a plan that contradicts itself is refused; new plans go last; the order can change', async () => {
    const api = fin.plans.api()
    await expect(api.create(plan({ amount: null }))).rejects.toThrow('Вкажіть суму')
    await expect(api.create(plan({ startMonth: addMonths(thisMonth, 9) }))).rejects.toThrow(
      'Початок'
    )
    const a = await api.create(plan({ title: 'А' }))
    const b = await api.create(plan({ title: 'Б', kind: 'payoff', amount: null }))
    expect((await api.list()).map((p) => p.title)).toEqual(['А', 'Б'])
    await api.reorder([b.id, a.id])
    expect((await api.list()).map((p) => p.title)).toEqual(['Б', 'А'])
    await expect(
      api.update({ id: a.id, patch: { kind: 'cushion', amount: null } })
    ).rejects.toThrow()
    expect((await api.update({ id: a.id, patch: { saved: 5000 } })).saved).toBe(5000)
  })

  it('plans go to the trash, are found by Ctrl+K and never reach AI', async () => {
    const api = fin.plans.api()
    const p = await api.create(plan({ note: 'Таємна ціль' }))
    expect(v.search.query({ text: 'Машина' }).map((h) => h.type)).toEqual(['finplan'])
    expect(v.registry.aiVisible('finplan')).toBe(false)
    expect(v.registry.aiText({ type: 'finplan', id: p.id })).toBeNull()
    expect(isAiPrivate('finplan')).toBe(true)
    expect(APP_SECTIONS.find((s) => s.path === '/finance/plans')).toMatchObject({
      types: [],
      action: null
    })
    await api.remove(p.id)
    expect(await api.list()).toEqual([])
    expect((await api.context()).plans).toEqual([])
  })

  it('balances are a plain list, never part of a plan by themselves', async () => {
    const api = fin.plans.api()
    const b = await api.createBalance({ name: 'Картка', amount: 50000 })
    await api.updateBalance({ id: b.id, patch: { amount: 52000 } })
    expect((await api.balances()).map((x) => x.amount)).toEqual([52000])
    await api.create(plan())
    const ctx = await api.context()
    expect(ctx.balances).toHaveLength(1)
    expect(ctx.plans[0].saved).toBe(0)
    await api.removeBalance(b.id)
    expect(await api.balances()).toEqual([])
  })
})

describe('plans: review fixes in main', () => {
  it('a legacy withdrawal at rate 1 between currencies is no rate', async () => {
    await fin
      .api()
      .createWithdrawal({
        amount: 100,
        currency: 'USD',
        rate: 1,
        receivedCurrency: 'UAH',
        at: ago(1)
      })
    expect((await fin.plans.api().context()).lastRates).toEqual([])
  })

  it('the current month says what already happened: received, paid, spent against limits', async () => {
    const fa = fin.api()
    const salary = await fa.createRegularIncome({ title: 'Зарплата', amount: 40000, day: 1 })
    await fa.setRegularIncomeReceived({ id: salary.id, month: thisMonth, received: true })
    const rent = await fa.createSubscription({ title: 'Оренда', amount: 15000, currency: 'UAH' })
    await fa.setSubscriptionPaid({ id: rent.id, month: thisMonth, paid: true })
    await fa.createLivingLimit({ category: 'groceries', amount: 8000 })
    await fa.createExpense({
      title: 'Сільпо',
      amount: 1200,
      currency: 'UAH',
      category: 'groceries',
      at: Date.now()
    })
    const cur = (await fin.plans.api().context()).current
    expect(cur.receivedRegular).toEqual([salary.id])
    expect(cur.paidRegular).toEqual([rent.id])
    expect(cur.livingSpent).toEqual([{ category: 'groceries', currency: 'UAH', amount: 1200 }])
  })

  it('no deadline past 20 years; a plan back from the trash goes last', async () => {
    const api = fin.plans.api()
    await expect(api.create(plan({ deadline: addMonths(thisMonth, 240) }))).rejects.toThrow(
      '20 років'
    )
    const a = await api.create(plan({ title: 'А' }))
    await api.create(plan({ title: 'Б' }))
    await api.remove(a.id)
    await v.trash.restore({ type: 'finplan', id: a.id })
    expect((await api.list()).map((p) => p.title)).toEqual(['Б', 'А'])
  })
})
