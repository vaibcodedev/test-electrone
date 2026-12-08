import { forecastPlans, type PlanForecast, type PlanResult } from '@shared/domain/plan-engine'
import {
  DEFAULT_PLAN_SETTINGS,
  addMonths,
  monthOf,
  type CashBalance,
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanDebt
} from '@shared/domain/plans'
import { DEBT_CARD, DEBT_INSTALLMENT, DEBT_PLAIN } from '../../debts/components/debts.fixtures'

const NOW = Date.now()
const DAY = 86_400_000
export const MONTH = monthOf(NOW)

const entity = { position: 0, savedAt: null, createdAt: NOW - 30 * DAY, updatedAt: NOW - DAY }
/** A monthly regular income's schedule (the day goes next to it). */
const MONTHLY = {
  period: 'month',
  weekday: 1,
  everyWeeks: 1,
  weekdaysOnly: false,
  createdAt: NOW - 90 * DAY
} as const

const plan = (id: string, title: string, extra: Partial<Plan>): Plan => ({
  ...entity,
  id,
  title,
  kind: 'save',
  amount: 120_000,
  currency: 'UAH',
  deadline: addMonths(MONTH, 8),
  startMonth: MONTH,
  saved: 20_000,
  savedCurrency: null,
  cushionMonths: null,
  debtIds: null,
  debtOrder: 'deadline',
  note: '',
  ...extra
})

/** Fits: a sum by a month. */
export const PLAN_SAVE: Plan = plan('pl1', 'Новий ноутбук', {})
/** Does not fit: too big for the time. */
export const PLAN_SHORT: Plan = plan('pl2', 'Відпустка на морі', {
  position: 1,
  amount: 900_000,
  deadline: addMonths(MONTH, 3),
  saved: 0
})
export const PLAN_PAYOFF: Plan = plan('pl3', 'Закрити всі борги', {
  position: 2,
  kind: 'payoff',
  amount: null,
  deadline: addMonths(MONTH, 14),
  saved: 0
})
export const PLAN_CUSHION: Plan = plan('pl4', 'Подушка безпеки', {
  position: 3,
  kind: 'cushion',
  amount: null,
  cushionMonths: 3,
  deadline: addMonths(MONTH, 24),
  saved: 10_000
})

const toPlanDebt = (d: typeof DEBT_CARD): PlanDebt => ({
  id: d.id,
  title: d.title,
  currency: d.currency,
  dueAt: d.dueAt,
  required: d.required,
  paidThisMonth: d.paidThisMonth,
  paidByStart: d.paidByStart,
  kind: d.kind,
  balance: d.balance,
  rate: d.rate,
  ratePeriod: d.ratePeriod,
  minPayment: d.minPayment,
  minPercent: d.minPercent,
  payDay: d.payDay,
  graceUntil: d.graceUntil,
  paymentsLeft: d.paymentsLeft,
  monthlyFee: d.monthlyFee,
  feeStopsEarly: d.feeStopsEarly,
  startAt: d.startAt,
  startPaid: d.startPaid
})

const past = (n: number): string => addMonths(MONTH, -n)

export const CONTEXT: PlanContext = {
  now: NOW,
  month: MONTH,
  settings: {
    ...DEFAULT_PLAN_SETTINGS,
    margin: 3000,
    rates: [{ currency: 'USD', sell: 41.2, buy: 41.9 }],
    otherSpending: [{ currency: 'UAH', amount: 4000 }]
  },
  regularIncomes: [
    {
      id: 'r1',
      title: 'Зарплата (аванс)',
      amount: 20_000,
      currency: 'UAH',
      ...MONTHLY,
      day: 5,
      active: true,
      startedAt: null
    },
    {
      id: 'r2',
      title: 'Зарплата (основна)',
      amount: 35_000,
      currency: 'UAH',
      ...MONTHLY,
      day: 20,
      active: true,
      startedAt: null
    }
  ],
  incomeHistory: [6, 5, 4, 3, 2, 1].map((n, i) => ({
    month: past(n),
    contracts: { USD: 900 + i * 80 },
    oneOff: i % 2 ? { UAH: 3000 } : {}
  })),
  withdrawalFees: [{ currency: 'USD', share: 0.03 }],
  lastRates: [{ currency: 'USD', rate: 41.2, at: NOW - 20 * DAY }],
  regularPayments: [
    {
      id: 's1',
      title: 'Figma',
      amount: 15,
      currency: 'USD',
      period: 'monthly',
      essential: true,
      startedAt: null,
      billingDay: 1,
      billingMonth: 0
    },
    {
      id: 's2',
      title: 'Хостинг',
      amount: 9,
      currency: 'USD',
      period: 'monthly',
      essential: false,
      startedAt: null,
      billingDay: 1,
      billingMonth: 0
    },
    {
      id: 's3',
      title: 'Adobe (річна)',
      amount: 240,
      currency: 'USD',
      period: 'yearly',
      essential: false,
      startedAt: null,
      billingDay: 1,
      billingMonth: 0
    }
  ],
  livingLimits: [
    { id: 'l1', category: 'transport', currency: 'UAH', amount: 3000 },
    { id: 'l2', category: 'fun', currency: 'UAH', amount: 5000 }
  ],
  livingHistory: [6, 5, 4, 3, 2, 1].map((n) => ({
    month: past(n),
    spent: [
      { category: 'transport', currency: 'UAH', amount: 2400 },
      { category: 'fun', currency: 'UAH', amount: 5200 }
    ]
  })),
  otherHistory: [6, 5, 4, 3, 2, 1].map((n) => ({
    month: past(n),
    spent: [{ category: 'hardware', currency: 'UAH', amount: 3500 }]
  })),
  debts: [toPlanDebt(DEBT_CARD), toPlanDebt(DEBT_INSTALLMENT), toPlanDebt(DEBT_PLAIN)],
  owed: [
    { id: 'db4', title: 'Клієнт «Зерно» (аванс)', balance: 600, currency: 'USD', dueAt: null }
  ],
  balances: [],
  current: { receivedRegular: [{ id: 'r1', key: MONTH }], paidRegular: ['s1'], livingSpent: [] },
  plans: [PLAN_SAVE, PLAN_SHORT, PLAN_PAYOFF, PLAN_CUSHION],
  contributions: [],
  repayments: []
}

export const FORECAST: PlanForecast = forecastPlans(CONTEXT)

const resultOf = (id: string): PlanResult => {
  const r = FORECAST.plans.find((p) => p.id === id)
  if (!r) throw new Error(`No result for plan ${id}`)
  return r
}

export const RESULT_SAVE: PlanResult = resultOf('pl1')
export const RESULT_SHORT: PlanResult = resultOf('pl2')
export const RESULT_PAYOFF: PlanResult = resultOf('pl3')
export const RESULT_CUSHION: PlanResult = resultOf('pl4')

export const BALANCES: CashBalance[] = [
  {
    id: 'b1',
    name: 'Картка Mono',
    amount: 18_400,
    currency: 'UAH',
    createdAt: NOW,
    updatedAt: NOW
  },
  { id: 'b2', name: 'Готівка', amount: 300, currency: 'USD', createdAt: NOW, updatedAt: NOW }
]

export const CONTRIBUTION: PlanContribution = {
  id: 'c1',
  planId: 'pl1',
  amount: 5000,
  currency: 'UAH',
  at: NOW - 3 * DAY,
  note: 'З премії',
  createdAt: NOW,
  updatedAt: NOW
}
