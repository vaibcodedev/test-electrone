/**
 * Money at the limits: the biggest sums, every category limited, long histories, plans over 20 years. Sums can't be
 * entered negative — the minus comes as a result (spent far over the income, a debt paid over its balance).
 * Loaded by plain Node from scripts/fixtures.mjs too — type imports only (types.ts).
 */
import type { SeedContext, SeedStep } from './types'
import type { LivingCategory } from '@shared/domain/finance/living'
import type { Currency } from '@shared/domain/crm'
import type { DebtEntryKind } from '@shared/domain/debts'

const BIG = 99_999_999
const LIVING: LivingCategory[] = [
  'software',
  'hardware',
  'phone',
  'internet',
  'education',
  'taxes',
  'bank',
  'housing',
  'groceries',
  'transport',
  'health',
  'fun',
  'other'
]
const CURRENCIES: Currency[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP']
const ENTRY_KINDS: DebtEntryKind[] = ['repay', 'borrow', 'interest', 'fee']

function longTexts(ctx: SeedContext): { LONG: string; BODY: string } {
  const word = 'Суперкалiфраджилiстiкекспiалiдоцiозний'.repeat(4)
  return {
    LONG: `${word} ${'дуже довга назва запису '.repeat(25)}`.slice(0, ctx.max.title - 5),
    BODY: `${word}\n\n${'Довгий абзац тексту для перевірки переносу й обрізання. '.repeat(40)}`.slice(
      0,
      ctx.max.note
    )
  }
}

async function finance(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const { LONG, BODY } = longTexts(ctx)
  const now = Date.now()
  await add(api.finance.createSubscription({ title: LONG, amount: 999_999, billingDay: 3 }))
  await add(api.finance.createExpense({ title: LONG, amount: BIG, at: now }))
  await add(
    api.finance.createIncome({ title: LONG, amount: BIG, kind: 'gift', note: BODY, at: now })
  )
  await add(api.finance.createRegularIncome({ title: LONG, amount: BIG, day: 31, note: BODY }))
  // Weekly, every 2 weeks: a row per occurrence with the period badge next to the longest title.
  await add(
    api.finance.createRegularIncome({
      title: LONG,
      amount: BIG,
      period: 'week',
      weekday: 5,
      everyWeeks: 2
    })
  )
  // «На життя» with every category limited (the longest list), one far over its limit, one in a second currency.
  for (const category of LIVING)
    await add(api.finance.createLivingLimit({ category, amount: 9_999_999 }))
  await add(api.finance.createLivingLimit({ category: 'groceries', amount: 10, currency: 'USD' }))
  await add(
    api.finance.createExpense({
      title: LONG,
      amount: BIG,
      currency: 'UAH',
      category: 'groceries',
      at: now
    })
  )
  await add(
    api.finance.createExpense({
      title: LONG,
      amount: BIG,
      currency: 'EUR',
      category: 'fun',
      at: now
    })
  )
}

async function debts(ctx: SeedContext): Promise<void> {
  const { api, add, put } = ctx
  const { LONG, BODY } = longTexts(ctx)
  // A debt at the limits: a long name and note, the biggest sums, a long history (folded in the record).
  const debt = await add(
    api.debts.create({
      title: LONG,
      kind: 'card',
      currency: 'USD',
      startBalance: BIG,
      startAt: ctx.at(-400, 12),
      rate: 99,
      ratePeriod: 'month',
      minPayment: BIG,
      minPercent: 100,
      payDay: 31,
      graceUntil: ctx.at(1, 12),
      note: BODY
    })
  )
  put('debt', debt)
  for (let i = 0; i < 60; i++)
    await api.debts.addEntry({
      debtId: debt.id,
      kind: ENTRY_KINDS[i % 4],
      at: ctx.at(-400 + i * 6, 12),
      amount: BIG - i,
      charge: i % 4 === 0 ? 1_000_000 : null,
      spent: i % 4 === 0 ? 4_099_999_999 : null,
      spentCurrency: i % 4 === 0 ? 'UAH' : null,
      note: i % 8 === 0 ? LONG : '',
      overpay: true
    })
  await api.debts.addEntry({
    debtId: debt.id,
    kind: 'reconcile',
    at: Date.now(),
    amount: BIG,
    charge: 0,
    overpay: true
  })
  await add(
    api.debts.create({
      title: LONG,
      direction: 'owed',
      currency: 'UAH',
      startBalance: BIG,
      startAt: ctx.at(0, 0),
      dueAt: ctx.at(1, 12)
    })
  )
}

async function plans(ctx: SeedContext): Promise<void> {
  const { api, add, put } = ctx
  const { LONG, BODY } = longTexts(ctx)
  // Plans at the limits: the biggest sum over 20 years, a payoff of every debt, rates for each currency, long balances.
  await api.plans.setAssumptions({
    incomeMode: 'own',
    incomeOwn: BIG,
    margin: 1_000_000,
    rates: ['USD', 'EUR', 'PLN', 'GBP'].map((currency) => ({
      currency: currency as Currency,
      sell: 999.9999,
      buy: 1000
    })),
    otherSpending: [
      { currency: 'UAH', amount: BIG },
      { currency: 'USD', amount: BIG }
    ]
  })
  put(
    'finplan',
    await add(
      api.plans.create({
        title: LONG,
        amount: BIG,
        currency: 'USD',
        saved: BIG - 1,
        startMonth: ctx.month(0),
        deadline: ctx.month(239),
        note: BODY
      })
    )
  )
  await add(
    api.plans.create({
      title: LONG,
      kind: 'payoff',
      startMonth: ctx.month(0),
      deadline: ctx.month(1),
      debtOrder: 'rate'
    })
  )
  await add(
    api.plans.create({
      title: LONG,
      kind: 'cushion',
      cushionMonths: 24,
      startMonth: ctx.month(1),
      deadline: ctx.month(2)
    })
  )
  for (const currency of CURRENCIES)
    await add(api.plans.createBalance({ name: LONG.slice(0, 100), amount: BIG, currency }))
}

export const EXTREME_MONEY_STEPS: readonly SeedStep[] = [
  { label: 'Фінанси на межі лімітів', run: finance },
  { label: 'Борги на межі лімітів', run: debts },
  { label: 'Плани на межі лімітів', run: plans }
]
