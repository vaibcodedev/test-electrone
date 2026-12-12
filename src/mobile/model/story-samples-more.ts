/**
 * More of Фінанси for the phone app's stories (Storybook only) and tests: withdrawals and platform balances, «На
 * життя» of December 2026, a yearly payment of another month, a debt's history, and entries made on the phone.
 */
import type { OutboxEntry, PhoneSnapshot, SectionData } from '@shared/domain/phone'
import { SAMPLE_SNAPSHOT } from './story-samples'
import { SAMPLE_EXPENSES, SAMPLE_INCOME } from './story-samples-money'

const at = (d: number, m = 11): number => new Date(2026, m, d, 12).getTime()

export const SAMPLE_INCOME_MORE: SectionData<'income'> = {
  ...SAMPLE_INCOME,
  withdrawals: [
    {
      id: 'w1',
      platformId: 'pl1',
      platformName: 'Upwork',
      amount: 800,
      currency: 'USD',
      fee: 3,
      rate: 41.2,
      receivedCurrency: 'UAH',
      received: 32_836.4,
      method: 'Payoneer',
      at: at(8),
      note: ''
    },
    {
      id: 'w2',
      platformId: null,
      platformName: null,
      amount: 5_000,
      currency: 'UAH',
      fee: 0,
      rate: 1,
      receivedCurrency: 'UAH',
      received: 5_000,
      method: '',
      at: at(3),
      note: 'Повернення від клієнта напряму'
    }
  ],
  platforms: [
    { platformId: 'pl1', name: 'Upwork', currency: 'USD', balance: 1_240 },
    { platformId: 'pl2', name: 'Fiverr', currency: 'USD', balance: 0 }
  ]
}

const living = (spent: number, groceries: number): SectionData<'expenses'>['living'] => [
  {
    month: '2026-12',
    rows: [
      {
        limitId: 'l1',
        category: 'groceries',
        currency: 'UAH',
        limit: 8_000,
        spent: groceries,
        otherCurrencies: {}
      },
      {
        limitId: 'l2',
        category: 'transport',
        currency: 'UAH',
        limit: 1_500,
        spent,
        otherCurrencies: { USD: 12 }
      }
    ],
    budget: { UAH: 9_500 },
    spent: { UAH: groceries + spent }
  }
]

export const SAMPLE_EXPENSES_MORE: SectionData<'expenses'> = {
  ...SAMPLE_EXPENSES,
  regular: [
    ...SAMPLE_EXPENSES.regular.map((s) => ({ ...s, updatedAt: at(1), startedAt: null })),
    {
      id: 's3',
      title: 'Домен vault.dev',
      amount: 15,
      currency: 'USD',
      period: 'yearly',
      billingDay: 14,
      billingMonth: 2,
      category: 'software',
      active: true,
      essential: false,
      ownExpense: true,
      note: '',
      updatedAt: at(1),
      startedAt: null
    }
  ],
  living: living(1_720, 5_380)
}

const debts = SAMPLE_SNAPSHOT.sections.debts!

export const SAMPLE_DEBTS_MORE: SectionData<'debts'> = {
  ...debts,
  items: debts.items.map((d) => ({
    ...d,
    history: [
      {
        id: 'h3',
        kind: 'interest',
        at: at(1),
        amount: 330,
        delta: 330,
        balanceAfter: 8_830,
        charged: 330,
        spent: null,
        spentCurrency: null,
        forMonth: null,
        note: ''
      },
      {
        id: 'h2',
        kind: 'repay',
        at: at(20, 10),
        amount: 2_000,
        delta: -1_500,
        balanceAfter: 8_500,
        charged: 500,
        spent: null,
        spentCurrency: null,
        forMonth: '2026-11',
        note: 'З картки Моно'
      },
      {
        id: 'h1',
        kind: 'borrow',
        at: at(3, 10),
        amount: 10_000,
        delta: 10_000,
        balanceAfter: 10_000,
        charged: 0,
        spent: null,
        spentCurrency: null,
        forMonth: null,
        note: 'Ноутбук'
      }
    ]
  }))
}

export const SAMPLE_MORE_SNAPSHOT: PhoneSnapshot = {
  ...SAMPLE_SNAPSHOT,
  sections: {
    ...SAMPLE_SNAPSHOT.sections,
    income: SAMPLE_INCOME_MORE,
    expenses: SAMPLE_EXPENSES_MORE,
    debts: SAMPLE_DEBTS_MORE
  }
}

const queued = (id: string, op: OutboxEntry['op']): OutboxEntry => ({
  id,
  op,
  createdAt: at(10),
  state: 'queued',
  message: null
})

/** A withdrawal from Upwork made on the phone: off the balance, its fee off the month's profit. */
export const SAMPLE_WITHDRAWAL = queued('m5', {
  type: 'withdrawal.create',
  platformId: 'pl1',
  amount: 200,
  currency: 'USD',
  fee: 2,
  rate: 41.3,
  receivedCurrency: 'UAH',
  received: null,
  method: '',
  at: at(10),
  note: ''
})

/** Groceries bought today: in «На життя» before Vault has them. */
export const SAMPLE_GROCERIES = queued('m6', {
  type: 'expense.create',
  title: 'Сільпо',
  amount: 640,
  currency: 'UAH',
  category: 'groceries',
  at: at(10),
  note: ''
})

/** Interest on the card, added on the phone. */
export const SAMPLE_INTEREST = queued('m7', {
  type: 'debt.entry',
  debtId: 'd1',
  kind: 'interest',
  amount: 280,
  at: at(10),
  note: ''
})
