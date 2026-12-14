import { currentMonth, monthRange } from '@/lib/format/month'
import type {
  Expense,
  FinanceOverview,
  Income,
  IncomeRow,
  LivingLimit,
  LivingRow,
  RegularIncomeMonthRow,
  Subscription,
  SubscriptionMonthRow,
  Withdrawal
} from '@shared/domain/finance'
import { baseMinus, BaseTally, livingRows, type BaseMoney } from '@shared/domain/finance'

export const MONTH = currentMonth()
export const [FROM, TO] = monthRange(MONTH)
export const MID_MONTH = FROM + (TO - FROM) / 2
const DAY = 86_400_000

export const EXPENSE: Expense = {
  id: 'x1',
  title: 'Нова клавіатура',
  amount: 85,
  currency: 'USD',
  category: 'hardware',
  at: MID_MONTH,
  subscriptionId: null,
  regularMonth: null,
  debtId: null,
  note: 'Для роботи, механічна.',
  createdAt: MID_MONTH
}

export const INCOME: Income = {
  id: 'i1',
  title: 'Подарунок на день народження',
  amount: 3000,
  currency: 'UAH',
  kind: 'gift',
  at: MID_MONTH,
  regularId: null,
  regularMonth: null,
  regularKey: null,
  note: '',
  createdAt: MID_MONTH,
  updatedAt: MID_MONTH
}

const regular = (
  id: string,
  title: string,
  amount: number,
  day: number,
  received: boolean
): RegularIncomeMonthRow => ({
  id,
  title,
  amount,
  currency: 'UAH',
  kind: 'salary',
  period: 'month',
  day,
  weekday: 1,
  everyWeeks: 1,
  weekdaysOnly: false,
  active: true,
  startedAt: null,
  note: '',
  createdAt: FROM - 90 * DAY,
  updatedAt: FROM - 90 * DAY,
  key: MONTH,
  dueAt: FROM + day * DAY,
  incomeId: received ? `inc-${id}` : null,
  receivedAmount: received ? amount : null,
  receivedCurrency: received ? 'UAH' : null,
  receivedAt: received ? FROM + day * DAY : null
})

export const REGULAR_ROWS: RegularIncomeMonthRow[] = [
  regular('r1', 'Зарплата (аванс)', 20000, 5, true),
  regular('r2', 'Зарплата (основна)', 35000, 20, false)
]

/** A weekly side income: four Saturdays of the month, the first two received. */
export const WEEKLY_ROWS: RegularIncomeMonthRow[] = [3, 10, 17, 24].map((day, i) => ({
  ...regular('w1', 'Репетиторство', 1200, day, i < 2),
  kind: 'side',
  period: 'week',
  weekday: 6,
  key: `${MONTH}-${String(day + 1).padStart(2, '0')}`
}))

const sub = (
  id: string,
  title: string,
  amount: number,
  paid: boolean,
  extra?: Partial<SubscriptionMonthRow>
): SubscriptionMonthRow => ({
  id,
  title,
  amount,
  currency: 'USD',
  period: 'monthly',
  billingDay: 12,
  billingMonth: 0,
  category: 'software',
  url: 'https://example.com',
  note: '',
  active: true,
  startedAt: null,
  ownExpense: true,
  essential: false,
  createdAt: FROM - 200 * DAY,
  updatedAt: FROM - 10 * DAY,
  credential: null,
  dueAt: FROM + 11 * DAY,
  expenseId: paid ? `e-${id}` : null,
  paidAmount: paid ? amount : null,
  paidCurrency: paid ? 'USD' : null,
  ...extra
})

export const SUBSCRIPTION_ROWS: SubscriptionMonthRow[] = [
  sub('s1', 'Figma', 15, true),
  sub('s2', 'Хостинг', 9, false, { dueAt: FROM + 2 * DAY }),
  sub('s3', 'Домен клієнта', 20, false, { ownExpense: false }),
  sub('s4', 'Adobe (річна)', 240, false, { period: 'yearly', billingMonth: 5 })
]

export const SUBSCRIPTION: Subscription = SUBSCRIPTION_ROWS[1]

export const WITHDRAWAL: Withdrawal = {
  id: 'w1',
  platformId: null,
  amount: 500,
  currency: 'USD',
  fee: 10,
  rate: 41.2,
  receivedCurrency: 'UAH',
  received: 20_188,
  method: 'Payoneer',
  at: MID_MONTH,
  note: '',
  createdAt: MID_MONTH
}

export const CONTRACT_ROWS: IncomeRow[] = [
  {
    paymentId: 'p1',
    projectId: 'pr1',
    projectTitle: 'Сайт кав’ярні',
    clientName: 'Кав’ярня «Зерно»',
    platformId: 'pl1',
    platformName: 'Upwork',
    gross: 800,
    feePercent: 10,
    fee: 80,
    net: 720,
    currency: 'USD',
    paidAt: MID_MONTH
  },
  {
    paymentId: 'p2',
    projectId: 'pr2',
    projectTitle: 'Внутрішня CRM',
    clientName: null,
    platformId: null,
    platformName: null,
    gross: 1500,
    feePercent: 0,
    fee: 0,
    net: 1500,
    currency: 'USD',
    paidAt: MID_MONTH
  }
]

export const LIMITS: LivingLimit[] = [
  {
    id: 'l1',
    category: 'transport',
    currency: 'UAH',
    amount: 3000,
    createdAt: FROM,
    updatedAt: FROM
  },
  { id: 'l2', category: 'fun', currency: 'UAH', amount: 5000, createdAt: FROM, updatedAt: FROM },
  { id: 'l3', category: 'health', currency: 'USD', amount: 100, createdAt: FROM, updatedAt: FROM }
]

export const LIVING_ROWS: LivingRow[] = livingRows(LIMITS, [
  { category: 'transport', currency: 'UAH', amount: 1200, subscriptionId: null },
  { category: 'fun', currency: 'UAH', amount: 6100, subscriptionId: null },
  { category: 'health', currency: 'USD', amount: 40, subscriptionId: null },
  { category: 'transport', currency: 'USD', amount: 12, subscriptionId: null }
])

/** USD at 41.5 ₴/$ and hryvnias as they are: what main counts in the base (convert.ts). */
export const inUah = (usd: number, uah = 0): BaseMoney =>
  new BaseTally('UAH').add(uah, 'UAH', 1).add(usd, 'USD', 41.5).money()

export const OVERVIEW: FinanceOverview = {
  months: Array.from({ length: 12 }, (_, i) => {
    const income = inUah(1700 + i * 130, 8000)
    const spent = inUah(600 + ((i * 70) % 300), 2500)
    return {
      month: `2026-${String(i + 1).padStart(2, '0')}`,
      net: { USD: 1500 + i * 120 },
      income: { USD: 1700 + i * 130, UAH: 8000 },
      expenses: { USD: 600 + ((i * 70) % 300), UAH: 2500 },
      profit: { USD: 1100 + i * 60, UAH: 5500 },
      inBase: { income, spent, profit: baseMinus(income, spent) }
    }
  }),
  platformBalances: [
    { platformId: 'pl1', name: 'Upwork', currency: 'USD', balance: 1240 },
    { platformId: 'pl2', name: 'Payoneer', currency: 'USD', balance: 310 }
  ],
  monthlySubscriptions: { USD: 44 }
}
