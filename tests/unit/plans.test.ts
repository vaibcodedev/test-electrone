/**
 * Фінплани in the real backend: what the engine is handed (a regular income never inside the median, other spending
 * without what a regular payment, a limit or a debt already covers), the shared assumptions, the plan rules, the
 * priority order, the trash and the AI privacy.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import type { DebtsApi } from '@shared/api'
import type { Debt } from '@shared/domain/debts'
import { addMonths, monthOf, type PlanInput } from '@shared/domain/plans'
import { forecastPlans } from '@shared/domain/plan-engine'
import { ICS_SOURCE_ITEMS } from '@shared/domain/calendar'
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
        key: addMonths(thisMonth, -k),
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
    await fin.api().createWithdrawal({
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
    await fa.setRegularIncomeReceived({ id: salary.id, key: thisMonth, received: true })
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
    expect(cur.receivedRegular).toEqual([{ id: salary.id, key: thisMonth }])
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

describe('plans: fact against plan (stage 4)', () => {
  const noon = (): number => new Date(new Date().setHours(12, 0, 0, 0)).getTime()
  const dayStartNow = (): number => new Date(new Date().setHours(0, 0, 0, 0)).getTime()
  const pause = (): Promise<void> => new Promise((res) => setTimeout(res, 5))

  it('«Відкласти»: recorded, edited, removed; never on a payoff plan or a future day', async () => {
    const api = fin.plans.api()
    const p = await api.create(plan({ startMonth: thisMonth, saved: 5000 }))
    expect(p.savedAt).toBeTypeOf('number')
    expect(p.savedCurrency).toBe('UAH')
    await pause()
    const c = await api.contribute({ planId: p.id, amount: 3000, at: noon() })
    let ctx = await api.context()
    expect(ctx.contributions!.map((x) => x.amount)).toEqual([3000])
    let r = forecastPlans(ctx).plans[0]
    expect(r.saved).toBe(8000)
    expect(r.month!.done).toBe(3000)
    await api.updateContribution({ id: c.id, patch: { amount: 4000 } })
    expect(forecastPlans(await api.context()).plans[0].saved).toBe(9000)
    await api.removeContribution(c.id)
    ctx = await api.context()
    expect(ctx.contributions).toEqual([])
    r = forecastPlans(ctx).plans[0]
    expect(r.saved).toBe(5000)

    const tomorrow = noon() + 36 * 3600_000
    await expect(api.contribute({ planId: p.id, amount: 1, at: tomorrow })).rejects.toThrow(
      'не пізніше сьогодні'
    )
    const pay = await api.create(plan({ title: 'Борги', kind: 'payoff', amount: null }))
    await expect(api.contribute({ planId: pay.id, amount: 1, at: noon() })).rejects.toThrow(
      'Внести платіж'
    )
  })

  it('a contribution is no expense and changes no balance', async () => {
    const api = fin.plans.api()
    await api.createBalance({ name: 'Картка', amount: 50000 })
    const p = await api.create(plan({ startMonth: thisMonth }))
    await pause()
    await api.contribute({ planId: p.id, amount: 3000, at: noon() })
    expect((await api.balances()).map((b) => b.amount)).toEqual([50000])
    expect(fin.expensesIn(dayStartNow(), noon() + 1000)).toEqual([])
    expect(fin.plans.contributedIn(dayStartNow(), noon() + 1000)).toEqual({ UAH: 3000 })
  })

  it('restating «Уже відкладено» holds the contributions before it; other fields keep the date', async () => {
    const api = fin.plans.api()
    const p = await api.create(plan({ startMonth: thisMonth }))
    await pause()
    await api.contribute({ planId: p.id, amount: 3000, at: noon() })
    const renamed = await api.update({ id: p.id, patch: { title: 'Інша назва' } })
    expect(renamed.savedAt).toBe(p.savedAt)
    await pause()
    const restated = await api.update({ id: p.id, patch: { saved: 3000 } })
    expect(restated.savedAt!).toBeGreaterThan(p.savedAt!)
    // 3 000 now, the contribution inside it — not 6 000.
    expect(forecastPlans(await api.context()).plans[0].saved).toBe(3000)
  })

  it('«Уже відкладено» keeps its currency across a kind switch; an empty one follows the target (flaw 2)', async () => {
    const api = fin.plans.api()
    await api.setAssumptions({ rates: [{ currency: 'USD', sell: 40, buy: 41 }] })
    const p = await api.create(plan({ amount: 5000, currency: 'USD', saved: 1000 }))
    expect(p.savedCurrency).toBe('USD')
    const payoff = await api.update({ id: p.id, patch: { kind: 'payoff' } })
    expect(payoff.savedCurrency).toBe('USD')
    // Read as dollars sold for hryvnias, not as 1 000 ₴.
    expect(forecastPlans(await api.context()).plans[0].saved).toBe(40000)
    const empty = await api.update({ id: p.id, patch: { saved: 0 } })
    expect(empty.savedCurrency).toBe('UAH')
  })

  it('a payoff plan’s pot shrinks by payments into its debts, a trashed debt too; deleting the payment restores it (flaw 1)', async () => {
    const debts = fin.debts.api()
    const api = fin.plans.api()
    const card = await debts.create({ title: 'Картка', startBalance: 50000, startAt: ago(1) })
    await api.create(
      plan({ title: 'Борги', kind: 'payoff', amount: null, saved: 30000, debtIds: [card.id] })
    )
    expect(forecastPlans(await api.context()).plans[0].saved).toBe(30000)
    await pause()
    // Paid in Борги (the plan's «Внести платіж» writes the same entry).
    const e = await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 30000 })
    let ctx = await api.context()
    expect(ctx.repayments!.map((x) => x.amount)).toEqual([30000])
    let r = forecastPlans(ctx).plans[0]
    expect(r.savedSpent).toBe(30000)
    expect(r.saved).toBe(0)
    expect(r.savedUsed).toBe(0)
    // The debt goes to the trash: the money was paid all the same.
    await debts.remove(card.id)
    ctx = await api.context()
    expect(ctx.repayments!.map((x) => x.trashed)).toEqual([true])
    expect(forecastPlans(ctx).plans[0].saved).toBe(0)
    await v.trash.restore({ type: 'debt', id: card.id })
    await debts.removeEntry(e.id)
    r = forecastPlans(await api.context()).plans[0]
    expect(r.saved).toBe(30000)
  })

  it('a plan in the trash takes its contributions along and brings them back', async () => {
    const api = fin.plans.api()
    const p = await api.create(plan({ startMonth: thisMonth }))
    await pause()
    await api.contribute({ planId: p.id, amount: 3000, at: noon() })
    await api.remove(p.id)
    expect((await api.context()).contributions).toEqual([])
    expect(fin.plans.contributedIn(dayStartNow(), noon() + 1000)).toEqual({})
    await v.trash.restore({ type: 'finplan', id: p.id })
    expect((await api.context()).contributions!.map((c) => c.amount)).toEqual([3000])
  })

  it('a debt entered after this month’s payment: «уже сплачено» asks for no payment again (flaw 4)', async () => {
    const debts = fin.debts.api()
    const card = await debts.create({
      title: 'Кредитка',
      kind: 'card',
      startBalance: 20000,
      startAt: noon(),
      minPayment: 1000,
      payDay: 1
    })
    expect(card.required).toBe(1000)
    expect(card.paidByStart).toBe(false)
    expect((await debts.summary()).dueThisMonth).toEqual({ UAH: 1000 })
    const paid = await debts.update({ id: card.id, patch: { startPaid: true } })
    expect(paid.paidByStart).toBe(true)
    expect((await debts.summary()).dueThisMonth).toEqual({})
    const ctx = await fin.plans.api().context()
    expect(ctx.debts[0].paidThisMonth).toBe(1000)
    expect(forecastPlans(ctx).months[0].debtPayments[0].required).toBe(0)
  })

  it('the weekly review: principal repaid is no expense, only the interest part is', async () => {
    const debts = fin.debts.api()
    const card = await debts.create({ title: 'Картка', startBalance: 5000, startAt: ago(1) })
    await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 1200, charge: 200 })
    expect(fin.debts.repaidIn(dayStartNow(), noon() + 1000)).toEqual({ UAH: 1000 })
    expect(fin.expensesIn(dayStartNow(), noon() + 1000).map((e) => e.amount)).toEqual([200])
  })

  it('the calendar: debt payment days and plan contributions, never among the .ics choices', async () => {
    const debts = fin.debts.api()
    const card = await debts.create({
      title: 'Кредитка',
      kind: 'card',
      startBalance: 20000,
      startAt: ago(2),
      minPayment: 1000,
      payDay: 10
    })
    const p = await fin.plans.api().create(plan({ startMonth: thisMonth }))
    await pause()
    await fin.plans.api().contribute({ planId: p.id, amount: 3000, at: noon() })
    const [y, m] = thisMonth.split('-').map(Number)
    const items = fin
      .calendarFeed(new Date(y, m - 1, 1).getTime(), new Date(y, m, 0, 23).getTime())
      .filter((i) => i.source === 'finance')
    expect(items.find((i) => i.key === `debt-pay:${card.id}:${thisMonth}`)).toMatchObject({
      done: false,
      route: `/finance/debts?open=${card.id}`
    })
    expect(items.some((i) => i.key.startsWith('plan-contribution:') && i.done)).toBe(true)
    expect(items.some((i) => i.key === `plan-month:${p.id}:${thisMonth}`)).toBe(true)
    expect(Object.values(ICS_SOURCE_ITEMS).flat()).not.toContain('finance')
  })

  describe('review: money paid from «Уже відкладено» never comes back', () => {
    /** A payoff plan with 30 000 put aside for a 50 000 debt, then 30 000 paid into it. */
    async function paid(): Promise<{ planId: string; debtId: string; entryId: string }> {
      const debts = fin.debts.api()
      const card = await debts.create({ title: 'Картка', startBalance: 50000, startAt: ago(1) })
      const p = await fin.plans
        .api()
        .create(plan({ title: 'Борги', kind: 'payoff', amount: null, saved: 30000 }))
      await pause()
      const e = await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 30000 })
      expect(forecastPlans(await fin.plans.api().context()).plans[0].saved).toBe(0)
      return { planId: p.id, debtId: card.id, entryId: e.id }
    }
    const savedNow = async (): Promise<number> =>
      forecastPlans(await fin.plans.api().context()).plans[0].saved

    it('1: switching the payoff plan to saving keeps it spent', async () => {
      const { planId } = await paid()
      const p = await fin.plans.api().update({ id: planId, patch: { kind: 'save', amount: 50000 } })
      expect(p.saved).toBe(0)
      expect(await savedNow()).toBe(0)
    })

    it('2: taking the paid debt out of the plan («Усі» → «Вибрані») keeps it spent', async () => {
      const { planId } = await paid()
      const other = await fin.debts
        .api()
        .create({ title: 'Друг', startBalance: 10000, startAt: ago(1) })
      await fin.plans.api().update({ id: planId, patch: { debtIds: [other.id] } })
      expect(await savedNow()).toBe(0)
    })

    it('3: purging the paid debt from the trash keeps it spent', async () => {
      const { debtId } = await paid()
      await fin.debts.api().remove(debtId)
      v.trash.purge({ type: 'debt', id: debtId })
      expect((await fin.plans.api().context()).repayments).toEqual([])
      expect(await savedNow()).toBe(0)
    })

    it('«Скасувати» back to the payoff state stays consistent; back to saving keeps it spent', async () => {
      const { planId } = await paid()
      const snap = v.revisions.snapshot({ type: 'finplan', id: planId })
      await fin.plans.api().update({ id: planId, patch: { kind: 'save', amount: 50000 } })
      v.revisions.revert({ type: 'finplan', id: planId }, snap)
      expect((await fin.plans.api().get(planId))!.kind).toBe('payoff')
      expect(await savedNow()).toBe(0)
      // A snapshot of saving with 30 000, taken before the payments: back to it, the money stays spent.
      const debts = fin.debts.api()
      const card2 = await debts.create({ title: 'Ще картка', startBalance: 50000, startAt: ago(1) })
      const s = await fin.plans.api().create(plan({ title: 'Ціль', amount: 50000, saved: 30000 }))
      const before = v.revisions.snapshot({ type: 'finplan', id: s.id })
      await fin.plans.api().update({ id: s.id, patch: { kind: 'payoff', debtIds: [card2.id] } })
      await pause()
      await debts.addEntry({ debtId: card2.id, kind: 'repay', at: noon(), amount: 30000 })
      v.revisions.revert({ type: 'finplan', id: s.id }, before)
      const r = forecastPlans(await fin.plans.api().context()).plans.find((x) => x.id === s.id)!
      expect(r.kind).toBe('save')
      expect(r.saved).toBe(0)
    })

    it('6: an old payment made bigger after the statement: the increase comes off', async () => {
      const debts = fin.debts.api()
      const card = await debts.create({ title: 'Картка', startBalance: 50000, startAt: ago(1) })
      const e = await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 10000 })
      await pause()
      await fin.plans
        .api()
        .create(plan({ title: 'Борги', kind: 'payoff', amount: null, saved: 30000 }))
      expect(await savedNow()).toBe(30000)
      await pause()
      await debts.updateEntry({ id: e.id, patch: { amount: 15000 } })
      expect(await savedNow()).toBe(25000)
      // Made smaller again: a correction, nothing comes back.
      await debts.updateEntry({ id: e.id, patch: { amount: 12000 } })
      expect(await savedNow()).toBe(25000)
    })
  })

  it('4: a contribution inside «Уже відкладено» is changed through the field, not on its own', async () => {
    const api = fin.plans.api()
    const p = await api.create(plan({ startMonth: thisMonth, saved: 5000 }))
    await pause()
    const c = await api.contribute({ planId: p.id, amount: 3000, at: noon() })
    await pause()
    await api.update({ id: p.id, patch: { saved: 9000 } })
    await expect(api.removeContribution(c.id)).rejects.toThrow('уже входить')
    await expect(api.updateContribution({ id: c.id, patch: { amount: 100 } })).rejects.toThrow(
      'уже входить'
    )
    expect(forecastPlans(await api.context()).plans[0].saved).toBe(9000)
  })

  it('5: an installment entered after paying, its payment day still ahead: the paid one is no payment left', async () => {
    const debts = fin.debts.api()
    // Entered on the 1st with 3 payments left after this month's one (on the 28th), paid early.
    const [sy, sm] = thisMonth.split('-').map(Number)
    const inst = await debts.create({
      title: 'Ноутбук',
      kind: 'installment',
      startBalance: 3000,
      startAt: new Date(sy, sm - 1, 1, 12).getTime(),
      paymentsLeft: 3,
      payDay: 28,
      startPaid: true
    })
    expect(inst.required).toBe(1000)
    const [y, m] = thisMonth.split('-').map(Number)
    const items = fin
      .calendarFeed(new Date(y, m - 1, 1).getTime(), new Date(y, m + 4, 0).getTime())
      .filter((i) => i.key.startsWith(`debt-pay:${inst.id}`))
    // This month (paid, inside the balance) and three more.
    expect(items.map((i) => i.done)).toEqual([true, false, false, false])
  })

  it('9: the currency of «Уже відкладено» never changes alone', async () => {
    const api = fin.plans.api()
    await api.setAssumptions({ rates: [{ currency: 'USD', sell: 41, buy: 41.6 }] })
    const p = await api.create(plan({ saved: 8000 }))
    await expect(api.update({ id: p.id, patch: { savedCurrency: 'USD' } })).rejects.toThrow(
      'разом із сумою'
    )
    const usd = await api.update({ id: p.id, patch: { savedCurrency: 'USD', saved: 8000 } })
    expect(usd).toMatchObject({ saved: 8000, savedCurrency: 'USD' })
  })

  it('8: «Гроші на витрати до кінця місяця» lose what is put aside after them', async () => {
    const api = fin.plans.api()
    const p = await api.create(plan({ startMonth: thisMonth }))
    await api.setAssumptions({ inHand: [{ currency: 'UAH', amount: 20000 }] })
    expect((await api.assumptions()).inHandAt).toBeTypeOf('number')
    await pause()
    await api.contribute({ planId: p.id, amount: 5000, at: noon() })
    const f = forecastPlans(await api.context())
    expect(f.inHand).toEqual([{ currency: 'UAH', amount: 20000 }])
    expect(f.inHandLeft).toEqual([{ currency: 'UAH', amount: 15000 }])
  })

  describe('re-review', () => {
    it('N1: setting money in hand again never brings back what was put aside since', async () => {
      const api = fin.plans.api()
      const p = await api.create(plan({ startMonth: thisMonth }))
      await api.setAssumptions({ inHand: [{ currency: 'UAH', amount: 20000 }] })
      await pause()
      await api.contribute({ planId: p.id, amount: 5000, at: noon() })
      await pause()
      // A client that resends the stated figure with a new currency: the hryvnias keep only what is left.
      await api.setAssumptions({
        rates: [{ currency: 'USD', sell: 41, buy: 41.6 }],
        inHand: [
          { currency: 'UAH', amount: 20000 },
          { currency: 'USD', amount: 100 }
        ]
      })
      let f = forecastPlans(await api.context())
      expect(f.inHandLeft).toEqual([
        { currency: 'UAH', amount: 15000 },
        { currency: 'USD', amount: 100 }
      ])
      // The app's own editor sends what is left; a changed figure is the person's new word.
      await api.setAssumptions({
        inHand: [
          { currency: 'UAH', amount: 15000 },
          { currency: 'USD', amount: 50 }
        ]
      })
      f = forecastPlans(await api.context())
      expect(f.inHandLeft).toEqual([
        { currency: 'UAH', amount: 15000 },
        { currency: 'USD', amount: 50 }
      ])
    })

    it('gap: a debt payment beyond the required one, made after them, comes off the money in hand', async () => {
      const debts = fin.debts.api()
      const card = await debts.create({
        title: 'Кредитка',
        kind: 'card',
        startBalance: 20000,
        startAt: ago(2),
        minPayment: 1000
      })
      await fin.plans.api().setAssumptions({ inHand: [{ currency: 'UAH', amount: 20000 }] })
      await pause()
      await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 6000 })
      const f = forecastPlans(await fin.plans.api().context())
      // 1 000 of it was the month's required payment (the need shrank too); the 5 000 beyond it left the money in hand.
      expect(f.inHandLeft).toEqual([{ currency: 'UAH', amount: 15000 }])
    })

    describe('money in hand: a payment for another month, or with nothing required, is all outflow', () => {
      const card = (over: Record<string, unknown> = {}): Promise<Debt> =>
        fin.debts.api().create({
          title: 'Кредитка',
          kind: 'card',
          startBalance: 50000,
          startAt: ago(2),
          minPayment: 1000,
          ...over
        })
      const left = async (): Promise<unknown> =>
        forecastPlans(await fin.plans.api().context()).inHandLeft
      const setHand = async (): Promise<void> => {
        await fin.plans.api().setAssumptions({ inHand: [{ currency: 'UAH', amount: 20000 }] })
        await pause()
      }
      const repay = (
        debtId: string,
        amount: number,
        forMonth: string
      ): ReturnType<DebtsApi['addEntry']> =>
        fin.debts.api().addEntry({ debtId, kind: 'repay', at: noon(), amount, forMonth })

      it('a late payment for last month and a prepayment for next month come off whole', async () => {
        const d = await card()
        await setHand()
        await repay(d.id, 5000, addMonths(thisMonth, -1))
        expect(await left()).toEqual([{ currency: 'UAH', amount: 15000 }])
        await repay(d.id, 5000, addMonths(thisMonth, 1))
        expect(await left()).toEqual([{ currency: 'UAH', amount: 10000 }])
      })

      it('mixed on one debt: only this month’s payment is netted against the required one', async () => {
        const d = await card()
        await setHand()
        await repay(d.id, 6000, thisMonth)
        await repay(d.id, 2000, addMonths(thisMonth, -1))
        // 6 000 − 1 000 required + 2 000 for last month.
        expect(await left()).toEqual([{ currency: 'UAH', amount: 13000 }])
      })

      it('a debt entered after this month’s payment («уже сплачено»): what is paid now is all beyond', async () => {
        const d = await card({ startAt: noon(), minPayment: 5000, payDay: 1, startPaid: true })
        expect(d.paidByStart).toBe(true)
        await setHand()
        await repay(d.id, 3000, thisMonth)
        expect(await left()).toEqual([{ currency: 'UAH', amount: 17000 }])
      })
    })

    /** A payoff plan with 100 $ put aside and no dollar rate: what is left of it is unknown. */
    async function unknownPot(): Promise<{ planId: string; debtId: string; entryId: string }> {
      const debts = fin.debts.api()
      const card = await debts.create({ title: 'Картка', startBalance: 50000, startAt: ago(1) })
      const e = await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 1000 })
      await pause()
      const p = await fin.plans.api().create(
        plan({
          title: 'Борги',
          kind: 'payoff',
          amount: null,
          saved: 100,
          savedCurrency: 'USD',
          debtIds: [card.id]
        })
      )
      await pause()
      await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 2000 })
      return { planId: p.id, debtId: card.id, entryId: e.id }
    }

    it('N2: without the rate the debt is not purged and the figure is not wiped', async () => {
      const { planId, debtId } = await unknownPot()
      await fin.debts.api().remove(debtId)
      expect(() => v.trash.purge({ type: 'debt', id: debtId })).toThrow('курси')
      expect((await fin.plans.api().get(planId))!.saved).toBe(100)
      expect(v.trash.list().map((i) => i.id)).toContain(debtId)
      // «Очистити кошик» still purges the rest, says what stayed.
      const other = await fin.debts
        .api()
        .create({ title: 'Інший', startBalance: 10, startAt: ago(1) })
      await fin.debts.api().remove(other.id)
      expect(() => v.trash.empty()).toThrow('Видалено не все')
      const left = v.trash.list().map((i) => i.id)
      expect(left).toContain(debtId)
      expect(left).not.toContain(other.id)
      // The 30-day cleanup skips it quietly.
      expect(() => v.trash.purgeExpired()).not.toThrow()
    })

    it('N2: without the rate an old payment made bigger is refused, not wiping the figure', async () => {
      const { planId, entryId } = await unknownPot()
      await expect(
        fin.debts.api().updateEntry({ id: entryId, patch: { amount: 5000 } })
      ).rejects.toThrow('курси')
      expect(
        (await fin.debts.api().history((await fin.plans.api().get(planId))!.debtIds![0])).find(
          (h) => h.id === entryId
        )!.amount
      ).toBe(1000)
      expect((await fin.plans.api().get(planId))!.saved).toBe(100)
    })

    it('N2: «Скасувати» that can’t tell what is left is refused', async () => {
      const api = fin.plans.api()
      await api.setAssumptions({ rates: [{ currency: 'USD', sell: 41, buy: 41.6 }] })
      const { planId } = await unknownPot()
      const snap = v.revisions.snapshot({ type: 'finplan', id: planId })
      await api.update({ id: planId, patch: { kind: 'save', amount: 50000 } })
      await api.setAssumptions({ rates: [] })
      expect(() => v.revisions.revert({ type: 'finplan', id: planId }, snap)).toThrow('курси')
      expect((await api.get(planId))!.kind).toBe('save')
    })

    it('N3: «Скасувати» never brings back what the app fixed in the session; the person’s own figure it does undo', async () => {
      const debts = fin.debts.api()
      const api = fin.plans.api()
      const card = await debts.create({ title: 'Картка', startBalance: 50000, startAt: ago(1) })
      const e = await debts.addEntry({ debtId: card.id, kind: 'repay', at: noon(), amount: 10000 })
      await pause()
      const p = await api.create(
        plan({ title: 'Борги', kind: 'payoff', amount: null, saved: 30000, debtIds: [card.id] })
      )
      const savedNow = async (): Promise<number> =>
        forecastPlans(await api.context()).plans.find((x) => x.id === p.id)!.saved
      let snap = v.revisions.snapshot({ type: 'finplan', id: p.id })
      await pause()
      await debts.updateEntry({ id: e.id, patch: { amount: 15000 } })
      expect(await savedNow()).toBe(25000)
      v.revisions.revert({ type: 'finplan', id: p.id }, snap)
      expect(await savedNow()).toBe(25000)
      // The person's own figure: «Скасувати» undoes it.
      snap = v.revisions.snapshot({ type: 'finplan', id: p.id })
      await pause()
      await api.update({ id: p.id, patch: { saved: 10000 } })
      expect(await savedNow()).toBe(10000)
      v.revisions.revert({ type: 'finplan', id: p.id }, snap)
      expect(await savedNow()).toBe(25000)
    })
  })

  it('the morning reminder counts, never names: a payment due today', async () => {
    await fin.debts.api().create({
      title: 'Таємний борг',
      kind: 'card',
      startBalance: 20000,
      startAt: ago(2),
      minPayment: 1000,
      payDay: new Date().getDate()
    })
    expect(fin.remindersDue(Date.now()).debts).toBe(1)
  })
})
