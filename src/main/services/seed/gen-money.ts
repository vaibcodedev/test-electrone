/**
 * Generated sections for «Усі стани» and «Багато»: money over the last six months (charts by month), every
 * category and currency, regular payments paid and not, debts of every kind with a long history, plans of every
 * kind with contributions, cash balances.
 */
import { CURRENCIES } from '@shared/domain/crm'
import { DEBT_DIRECTIONS, DEBT_KINDS, OWED_KINDS, RATE_PERIODS } from '@shared/domain/debts/schemas'
import { EXPENSE_INPUT_CATEGORIES, INCOME_KINDS, LIVING_CATEGORIES } from '@shared/domain/finance'
import { REGULAR_PERIODS } from '@shared/domain/finance/regular-schedule'
import { SUBSCRIPTION_PERIODS } from '@shared/domain/finance/subscriptions'
import { DEBT_ORDERS, PLAN_KINDS } from '@shared/domain/plans/plan'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, phrase, spreadBack, textOf, titleOf } from './vary'

const SHOPS = ['Сільпо', 'АТБ', 'Rozetka', 'Uklon', 'Аптека', 'Кав’ярня', 'Steam', 'Нова пошта']

async function flows(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', EXPENSE_INPUT_CATEGORIES.length)
  for (let i = 0; i < n; i++)
    await add(
      api.finance.createExpense({
        title: titleOf(ctx, i, cycle(SHOPS, i)),
        amount: 50 + ((i * 137) % 2500),
        currency: cycle(['UAH', 'UAH', 'UAH', 'USD', 'EUR'] as const, i),
        category: cycle(EXPENSE_INPUT_CATEGORIES, i),
        at: spreadBack(ctx, i, n, 180, 9 + (i % 12)),
        note: i % 4 ? '' : textOf(ctx, i, ctx.max.short)
      })
    )
  const nIncome = countOf(ctx, 'side', INCOME_KINDS.length * 2)
  for (let i = 0; i < nIncome; i++)
    await add(
      api.finance.createIncome({
        title: titleOf(ctx, i, cycle(['Продаж', 'Подарунок', 'Підробіток', 'Кешбек'], i)),
        amount: 300 + (i % 9) * 700,
        currency: cycle(CURRENCIES, i),
        kind: cycle(INCOME_KINDS, i),
        at: spreadBack(ctx, i, nIncome, 180, 15)
      })
    )
  const nRegular = countOf(ctx, 'side', REGULAR_PERIODS.length * 2)
  for (let i = 0; i < nRegular; i++) {
    const period = cycle(REGULAR_PERIODS, i)
    const r = await add(
      api.finance.createRegularIncome({
        title: titleOf(ctx, i, cycle(['Зарплата', 'Уроки', 'Оренда гаража', 'Стипендія'], i)),
        amount: 500 + (i % 6) * 1500,
        currency: cycle(['UAH', 'USD'] as const, i),
        kind: cycle(INCOME_KINDS, i),
        period,
        ...(period === 'month' ? { day: 1 + ((i * 5) % 28) } : {}),
        ...(period === 'week' ? { weekday: i % 7, everyWeeks: 1 + (i % 2) } : {}),
        ...(period === 'day' ? { weekdaysOnly: i % 2 === 0 } : {}),
        active: i % 7 !== 6,
        startedAt: ctx.at(-120, 12)
      })
    )
    if (i % 2 === 0 && period === 'month')
      await api.finance.setRegularIncomeReceived({ id: r.id, key: ctx.month(0), received: true })
  }
  const nSubs = countOf(ctx, 'side', SUBSCRIPTION_PERIODS.length * 3)
  for (let i = 0; i < nSubs; i++) {
    const sub = await add(
      api.finance.createSubscription({
        title: titleOf(ctx, i, cycle(['Хмара', 'Музика', 'IDE', 'Телефон', 'Хостинг', 'Домен'], i)),
        amount: 3 + (i % 10) * 12,
        currency: cycle(['USD', 'UAH', 'EUR'] as const, i),
        period: cycle(SUBSCRIPTION_PERIODS, i),
        billingDay: 1 + ((i * 3) % 28),
        ...(i % 2 ? { billingMonth: i % 12 } : {}),
        category: cycle(EXPENSE_INPUT_CATEGORIES, i),
        active: i % 6 !== 5,
        ownExpense: i % 8 !== 7,
        essential: i % 3 !== 0
      })
    )
    if (i % 3 === 1)
      await api.finance.setSubscriptionPaid({ id: sub.id, month: ctx.month(0), paid: true })
  }
  // «На життя»: limits per category (and a second currency in `many`).
  // One limit per category and currency: the ones another set made already are skipped.
  const taken = new Set(
    (await api.finance.livingLimits()).map((l) => `${l.category}:${l.currency}`)
  )
  const limits = ctx.scale.kind === 'many' ? 40 : LIVING_CATEGORIES.length
  for (
    let i = 0, made = 0;
    made < limits && i < LIVING_CATEGORIES.length * CURRENCIES.length;
    i++
  ) {
    const category = cycle(LIVING_CATEGORIES, i)
    const currency = cycle(CURRENCIES, Math.floor(i / LIVING_CATEGORIES.length) + 2)
    if (taken.has(`${category}:${currency}`)) continue
    made++
    await add(api.finance.createLivingLimit({ category, currency, amount: 500 + (i % 7) * 1000 }))
  }
}

async function debts(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'side', DEBT_KINDS.length * 2)
  const own: string[] = []
  for (let i = 0; i < n; i++) {
    const direction = cycle(DEBT_DIRECTIONS, i >> 2)
    const kind = direction === 'owed' ? cycle(OWED_KINDS, i) : cycle(DEBT_KINDS, i)
    const debt = await add(
      api.debts.create({
        title: titleOf(ctx, i, cycle(['Кредитка', 'Позика', 'Розстрочка', 'Друг'], i)),
        direction,
        kind,
        currency: cycle(CURRENCIES, i),
        startBalance: 1000 + (i % 8) * 2500,
        startAt: ctx.at(-60 - i, 12),
        ...(i % 3 === 0 ? { dueAt: ctx.at(cycle([-5, 0, 30, 90], i), 12) } : {}),
        ...(direction === 'owe' && kind !== 'plain'
          ? {
              rate: 2 + (i % 4),
              ratePeriod: cycle(RATE_PERIODS, i),
              minPayment: 100,
              payDay: 1 + (i % 28)
            }
          : {}),
        note: textOf(ctx, i, ctx.max.note)
      })
    )
    ctx.put('debt', debt)
    own.push(debt.id)
    // A closed debt: repaid in full.
    if (i % 5 === 4)
      await api.debts.addEntry({
        debtId: debt.id,
        kind: 'repay',
        at: ctx.at(-1, 12),
        amount: debt.startBalance
      })
  }
  // One debt with a long history (the record folds it).
  const long = own[0]
  const k = countOf(ctx, 'nested', 8)
  if (long)
    for (let i = 0; i < k; i++)
      await api.debts.addEntry({
        debtId: long,
        kind: cycle(['borrow', 'interest', 'repay', 'fee'] as const, i),
        at: spreadBack(ctx, k - i, k, 55, 12),
        amount: 50 + (i % 5) * 40,
        note: i % 4 ? '' : `Запис ${i + 1}`
      })
}

async function plans(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  await api.plans.setAssumptions({
    incomeMode: 'own',
    incomeOwn: 60000,
    margin: 3000,
    // Every currency the sets use has a rate: the plans compute instead of «Потрібен курс».
    rates: [
      { currency: 'USD', sell: 41.2, buy: 41.6 },
      { currency: 'EUR', sell: 44.5, buy: 45.1 },
      { currency: 'PLN', sell: 10.2, buy: 10.5 },
      { currency: 'GBP', sell: 52.1, buy: 52.9 }
    ]
  })
  const n = countOf(ctx, 'side', PLAN_KINDS.length * 2)
  for (let i = 0; i < n; i++) {
    const kind = cycle(PLAN_KINDS, i)
    const start = i % 4 === 0 ? 0 : 1
    const plan = await add(
      api.plans.create({
        title: titleOf(ctx, i, `План: ${phrase(i)}`),
        kind,
        ...(kind === 'save'
          ? { amount: 5000 + i * 3000, currency: cycle(['UAH', 'USD'] as const, i) }
          : {}),
        ...(kind === 'cushion' ? { cushionMonths: 1 + (i % 6) } : {}),
        ...(kind === 'payoff' ? { debtOrder: cycle(DEBT_ORDERS, i) } : {}),
        startMonth: ctx.month(start),
        deadline: ctx.month(start + 2 + (i % 18)),
        ...(i % 3 === 1 ? { saved: 1000 } : {}),
        note: textOf(ctx, i, ctx.max.note)
      })
    )
    ctx.put('finplan', plan)
  }
  const first = ctx.ids('finplan').find((_, i) => i % 4 === 0)
  const k = countOf(ctx, 'nested', 4)
  if (first)
    for (let i = 0; i < k; i++)
      await api.plans.contribute({
        planId: first,
        amount: 200 + i * 10,
        at: ctx.at(-i * 2, 12),
        note: i % 3 ? '' : 'Відклав'
      })
  const nBalances = countOf(ctx, 'side', CURRENCIES.length)
  for (let i = 0; i < nBalances; i++)
    await add(
      api.plans.createBalance({
        name: titleOf(ctx, i, cycle(['Картка', 'Готівка', 'Рахунок', 'Скарбничка'], i), 100),
        amount: (i % 6) * 4000,
        currency: cycle(CURRENCIES, i)
      })
    )
}

export const MONEY_STEPS: readonly SeedStep[] = [
  { label: 'Витрати й доходи', run: flows },
  { label: 'Борги', run: debts },
  { label: 'Фінплани', run: plans }
]
