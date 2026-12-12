/** Доходи й витрати for the phone app's stories (Storybook only): regular incomes and payments of December 2026. */
import type { OutboxEntry, PhoneSnapshot, SectionData } from '@shared/domain/phone'
import { SAMPLE_SNAPSHOT } from './story-samples'

const at = (d: number): number => new Date(2026, 11, d, 12).getTime()

const MONTH: SectionData<'income'>['months'][number] = {
  month: '2026-12',
  incomeTotal: { UAH: 31_200 },
  contracts: {},
  otherIncome: { UAH: 31_200 },
  expenses: { UAH: 450, USD: 12 },
  creditPurchases: {},
  profit: { UAH: 30_750, USD: -12 },
  expensesByCategory: [{ category: 'subscription', amount: 12, currency: 'USD' }]
}

const regular = (
  id: string,
  title: string,
  amount: number,
  schedule: Partial<NonNullable<SectionData<'income'>['regular']>[number]>
): NonNullable<SectionData<'income'>['regular']>[number] => ({
  id,
  updatedAt: at(1),
  title,
  amount,
  currency: 'UAH',
  kind: 'salary',
  period: 'month',
  day: 5,
  weekday: 1,
  everyWeeks: 1,
  weekdaysOnly: false,
  active: true,
  startedAt: null,
  note: '',
  ...schedule
})

const occurrence = (
  id: string,
  d: number,
  received: number | null
): NonNullable<SectionData<'income'>['regularMonths']>[number]['rows'][number] => ({
  id,
  key: `2026-12-${String(d).padStart(2, '0')}`,
  dueAt: at(d),
  received: received !== null,
  amount: received,
  currency: received === null ? null : 'UAH'
})

/** Mon–Fri of December 2026. */
const WEEKDAYS_DEC = [
  1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 28, 29, 30, 31
]

export const SAMPLE_INCOME: SectionData<'income'> = {
  months: [MONTH],
  other: [],
  contracts: [],
  regular: [
    regular('ri1', 'Зарплата', 30_000, {}),
    regular('ri2', 'Підробіток у кавʼярні', 1_200, { period: 'week', weekday: 6 }),
    regular('ri3', 'Чайові', 150, { period: 'day', weekdaysOnly: true, kind: 'side' }),
    regular('ri4', 'Стипендія', 2_000, { active: false, kind: 'other' })
  ],
  regularMonths: [
    {
      month: '2026-12',
      rows: [
        { ...occurrence('ri1', 5, 30_000), key: '2026-12' },
        occurrence('ri2', 5, 1_200),
        occurrence('ri2', 12, null),
        occurrence('ri2', 19, null),
        occurrence('ri2', 26, null),
        ...WEEKDAYS_DEC.map((d) => occurrence('ri3', d, d < 10 ? 150 : null))
      ]
    }
  ]
}

export const SAMPLE_EXPENSES: SectionData<'expenses'> = {
  months: [MONTH],
  items: [],
  regular: [
    {
      id: 's1',
      title: 'Хостинг',
      amount: 12,
      currency: 'USD',
      period: 'monthly',
      billingDay: 5,
      billingMonth: 0,
      category: 'subscription',
      active: true,
      essential: true,
      ownExpense: true,
      note: ''
    },
    {
      id: 's2',
      title: 'Мобільний звʼязок',
      amount: 450,
      currency: 'UAH',
      period: 'monthly',
      billingDay: 20,
      billingMonth: 0,
      category: 'phone',
      active: true,
      essential: true,
      ownExpense: true,
      note: ''
    }
  ],
  regularMonths: [
    {
      month: '2026-12',
      rows: [
        { id: 's1', dueAt: at(5), paid: true, paidAmount: 12 },
        { id: 's2', dueAt: at(20), paid: false, paidAmount: null }
      ]
    }
  ]
}

export const SAMPLE_MONEY_SNAPSHOT: PhoneSnapshot = {
  ...SAMPLE_SNAPSHOT,
  sections: { ...SAMPLE_SNAPSHOT.sections, income: SAMPLE_INCOME, expenses: SAMPLE_EXPENSES }
}

/** «Отримано» for today's tips, waiting for Vault. */
export const SAMPLE_MARK: OutboxEntry = {
  id: 'm1',
  op: {
    type: 'regular-income.receive',
    id: 'ri3',
    key: '2026-12-10',
    amount: 180,
    currency: 'UAH'
  },
  createdAt: at(10),
  state: 'queued',
  message: null
}

/** A coffee added on the phone, waiting for Vault: it is in the month's «Витрати» before Vault has it. */
export const SAMPLE_EXPENSE: OutboxEntry = {
  id: 'm2',
  op: {
    type: 'expense.create',
    title: 'Кава з колегами',
    amount: 240,
    currency: 'UAH',
    category: 'fun',
    at: at(10),
    note: ''
  },
  createdAt: at(10),
  state: 'queued',
  message: null
}

/** A repayment of the sample card made on the phone, waiting for Vault. */
export const SAMPLE_REPAYMENT: OutboxEntry = {
  id: 'm3',
  op: { type: 'debt.repay', debtId: 'd1', amount: 1_000, at: at(10), note: '', overpay: false },
  createdAt: at(10),
  state: 'sent',
  message: null
}

/** A saving plan, and money put aside for it on the phone. */
export const SAMPLE_PLANS: SectionData<'plans'> = {
  base: 'UAH',
  deficit: null,
  items: [
    {
      id: 'pl1',
      updatedAt: at(1),
      title: 'Ноутбук',
      kind: 'save',
      note: '',
      currency: 'UAH',
      start: '2026-12',
      deadline: '2027-06',
      status: 'fits',
      problem: null,
      target: 60_000,
      saved: 10_000,
      need: 50_000,
      monthly: 8_400,
      shortfall: 0,
      reachedAt: '2027-06',
      month: { month: '2026-12', plan: 8_400, done: 0, rest: 8_400, behind: 0 }
    }
  ]
}

export const SAMPLE_CONTRIBUTION: OutboxEntry = {
  id: 'm4',
  op: {
    type: 'plan.contribute',
    planId: 'pl1',
    amount: 2_000,
    currency: 'UAH',
    at: at(10),
    note: ''
  },
  createdAt: at(10),
  state: 'queued',
  message: null
}
