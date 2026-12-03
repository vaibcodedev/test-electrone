/**
 * «Заповнити демо-даними», the money and the job search: finance, debts, plans, a company and a vacancy.
 * Nothing here uses the records made before it (demo-seed.ts).
 */
import type { Api } from '@shared/api'
import { addDays, startOfDay } from '../core/util'

/** Local time `hour`:00, `days` from today (DST-safe: addDays, not + n * DAY_MS). */
export function at(days: number, hour: number): number {
  const d = new Date(addDays(startOfDay(Date.now()), days))
  d.setHours(hour, 0, 0, 0)
  return d.getTime()
}

/** Finance, debts, plans and job search, in that order. */
export async function seedMoney(api: Api, add: <T>(p: Promise<T>) => Promise<T>): Promise<void> {
  // Finance: a salary expected monthly (this month received), weekly lessons, a one-off income, regular payments, «На життя».
  const today = new Date()
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const salary = await add(
    api.finance.createRegularIncome({
      title: 'Зарплата',
      amount: 32000,
      day: 5,
      startedAt: at(-60, 12)
    })
  )
  await api.finance.setRegularIncomeReceived({ id: salary.id, key: month, received: true })
  // A weekly one: the Saturdays already passed this month are received.
  const lessons = await add(
    api.finance.createRegularIncome({
      title: 'Репетиторство',
      amount: 1200,
      kind: 'side',
      period: 'week',
      weekday: 6,
      startedAt: at(-60, 12)
    })
  )
  for (const r of await api.finance.regularIncomeMonth({ month }))
    if (r.id === lessons.id && r.dueAt < Date.now())
      await api.finance.setRegularIncomeReceived({ id: r.id, key: r.key, received: true })
  await add(
    api.finance.createIncome({
      title: 'Продаж старого монітора',
      amount: 4500,
      kind: 'sale',
      at: at(-1, 15)
    })
  )
  await add(
    api.finance.createSubscription({
      title: 'Оренда квартири',
      amount: 15000,
      currency: 'UAH',
      billingDay: 1,
      category: 'housing'
    })
  )
  await add(
    api.finance.createSubscription({
      title: 'Claude Max',
      amount: 100,
      billingDay: 12,
      essential: false
    })
  )
  await add(api.finance.createLivingLimit({ category: 'groceries', amount: 8000 }))
  await add(api.finance.createLivingLimit({ category: 'transport', amount: 1500 }))
  await add(api.finance.createLivingLimit({ category: 'fun', amount: 2000 }))
  await add(
    api.finance.createExpense({
      title: 'Сільпо',
      amount: 1240,
      currency: 'UAH',
      category: 'groceries',
      at: at(-1, 19)
    })
  )
  await add(
    api.finance.createExpense({
      title: 'Кіно',
      amount: 2300,
      currency: 'UAH',
      category: 'fun',
      at: at(-2, 20)
    })
  )

  // Debts: a credit card with its history, a loan in dollars, money a friend owes.
  const card = await add(
    api.debts.create({
      title: 'Монобанк, кредитка',
      kind: 'card',
      currency: 'UAH',
      startBalance: 18500,
      startAt: at(-40, 12),
      rate: 3.1,
      ratePeriod: 'month',
      minPayment: 100,
      minPercent: 5,
      payDay: 25
    })
  )
  await api.debts.addEntry({
    debtId: card.id,
    kind: 'borrow',
    at: at(-30, 18),
    amount: 2400,
    note: 'Навушники'
  })
  await api.debts.addEntry({ debtId: card.id, kind: 'interest', at: at(-15, 9), amount: 610 })
  await api.debts.addEntry({ debtId: card.id, kind: 'repay', at: at(-10, 10), amount: 4000 })
  await add(
    api.debts.create({
      title: 'Позика на ноутбук',
      kind: 'other',
      currency: 'USD',
      startBalance: 900,
      startAt: at(-20, 12),
      rate: 12,
      ratePeriod: 'year',
      minPayment: 100,
      payDay: 1
    })
  )
  await add(
    api.debts.create({
      title: 'Олег',
      direction: 'owed',
      startBalance: 3000,
      startAt: at(-7, 12),
      dueAt: at(20, 12)
    })
  )

  // Finance plans: save for a car, pay the debts off; income beyond the salary and the dollar rates set by hand.
  const ahead = (n: number): string => {
    const d = new Date(today.getFullYear(), today.getMonth() + n, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }
  await api.plans.setAssumptions({
    incomeMode: 'own',
    incomeOwn: 45000,
    margin: 2000,
    rates: [{ currency: 'USD', sell: 41.2, buy: 41.6 }]
  })
  await add(
    api.plans.create({
      title: 'Закрити борги',
      kind: 'payoff',
      startMonth: ahead(1),
      deadline: ahead(3)
    })
  )
  await add(
    api.plans.create({
      title: 'Машина',
      amount: 200000,
      startMonth: ahead(1),
      deadline: ahead(8)
    })
  )
  // A cushion that runs now: «Відкласти» last month and this one.
  const cushion = await add(
    api.plans.create({
      title: 'Подушка',
      kind: 'cushion',
      amount: 60000,
      saved: 10000,
      startMonth: ahead(0),
      deadline: ahead(5)
    })
  )
  await api.plans.contribute({
    planId: cushion.id,
    amount: 8000,
    at: at(-32, 12),
    note: 'Із зарплати'
  })
  await api.plans.contribute({ planId: cushion.id, amount: 5000, at: at(0, 9) })
  await api.plans.createBalance({ name: 'Картка Приват', amount: 18000 })

  // Job search: a company, a vacancy on a seeded board, a question to practise.
  const company = await add(api.jobs.createCompany({ name: 'Grammarly', stack: 'React, TS' }))
  const djinni = (await api.jobs.boards()).find((b) => b.name === 'Djinni')
  await add(
    api.jobs.create({
      title: 'Middle Frontend Developer',
      companyId: company.id,
      boardId: djinni?.id,
      salaryMin: 2500,
      salaryMax: 3500
    })
  )
  await add(
    api.jobs.createQuestion({
      category: 'technical',
      topic: 'React',
      question: 'Чим useMemo відрізняється від useCallback?',
      answer: 'useMemo кешує значення, useCallback — саму функцію.',
      companyId: company.id
    })
  )
}
