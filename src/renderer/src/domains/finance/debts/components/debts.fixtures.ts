import type { Debt, DebtEntryRow, DebtSummary } from '@shared/domain/debts'

const NOW = Date.now()
const DAY = 86_400_000

const debt = (id: string, title: string, extra: Partial<Debt>): Debt => ({
  id,
  title,
  direction: 'owe',
  kind: 'plain',
  currency: 'UAH',
  startBalance: 40_000,
  startAt: NOW - 120 * DAY,
  dueAt: null,
  minPayment: null,
  minPercent: null,
  payDay: null,
  rate: null,
  ratePeriod: 'year',
  graceUntil: null,
  paymentsLeft: null,
  monthlyFee: null,
  feeStopsEarly: false,
  startPaid: false,
  note: '',
  createdAt: NOW - 120 * DAY,
  updatedAt: NOW - 2 * DAY,
  balance: 28_000,
  status: 'open',
  closedAt: null,
  entryCount: 3,
  charged: 0,
  required: null,
  paidThisMonth: 0,
  paidByStart: false,
  nextDueAt: null,
  overdue: null,
  ...extra
})

/** A card whose payment day passed unpaid: «Прострочено». */
export const DEBT_OVERDUE: Debt = debt('db5', 'Кредитка Privat', {
  kind: 'card',
  payDay: 2,
  required: 900,
  nextDueAt: NOW - 5 * DAY,
  overdue: { at: NOW - 5 * DAY, what: 'payment' }
})

/** A friend's debt with a due date. */
export const DEBT_PLAIN: Debt = debt('db1', 'Позика від Андрія', {
  dueAt: NOW + 20 * DAY,
  nextDueAt: NOW + 20 * DAY
})

export const DEBT_CARD: Debt = debt('db2', 'Кредитка Mono', {
  kind: 'card',
  startBalance: 30_000,
  balance: 22_400,
  rate: 36,
  ratePeriod: 'year',
  minPayment: 800,
  minPercent: 5,
  payDay: 25,
  graceUntil: NOW + 30 * DAY,
  charged: 1240,
  required: 1120,
  paidThisMonth: 400,
  nextDueAt: NOW + 6 * DAY
})

export const DEBT_INSTALLMENT: Debt = debt('db3', 'Розстрочка на ноутбук', {
  kind: 'installment',
  currency: 'UAH',
  startBalance: 60_000,
  balance: 42_000,
  minPayment: 5000,
  paymentsLeft: 9,
  monthlyFee: 300,
  payDay: 10,
  required: 5000,
  paidByStart: true,
  nextDueAt: NOW + 9 * DAY
})

export const DEBT_OWED: Debt = debt('db4', 'Клієнт «Зерно» (аванс)', {
  direction: 'owed',
  currency: 'USD',
  startBalance: 600,
  balance: 600
})

export const DEBT_CLOSED: Debt = debt('db5', 'Борг за курси', {
  balance: 0,
  status: 'closed',
  closedAt: NOW - 10 * DAY
})

export const DEBT_OVERPAID: Debt = debt('db6', 'Передоплата за хостинг', {
  balance: -500,
  status: 'overpaid'
})

export const DEBT_LONG: Debt = debt(
  'db7',
  'Дуже довга назва боргу, що перевіряє обрізання тексту в заголовку записи',
  { note: 'Довга нотатка. '.repeat(30) }
)

const entry = (
  id: string,
  kind: DebtEntryRow['kind'],
  daysAgo: number,
  amount: number,
  delta: number,
  balanceAfter: number,
  extra?: Partial<DebtEntryRow>
): DebtEntryRow => ({
  id,
  debtId: 'db2',
  kind,
  at: NOW - daysAgo * DAY,
  amount,
  charge: null,
  spent: null,
  spentCurrency: null,
  forMonth: null,
  note: '',
  createdAt: NOW - daysAgo * DAY,
  updatedAt: NOW - daysAgo * DAY,
  delta,
  balanceAfter,
  charged: 0,
  ...extra
})

export const HISTORY: DebtEntryRow[] = [
  entry('e1', 'repay', 3, 1000, -1000, 22_400, {
    charge: 300,
    charged: 300,
    note: 'Платіж за місяць'
  }),
  entry('e2', 'interest', 12, 640, 640, 23_400, { charged: 640 }),
  entry('e3', 'borrow', 25, 2400, 2400, 22_760, { note: 'Покупка техніки' }),
  entry('e4', 'reconcile', 40, 20_360, -400, 20_360),
  entry('e5', 'fee', 55, 150, 150, 20_760, { charged: 150 })
]

export const SUMMARY: DebtSummary = {
  count: 4,
  owe: { UAH: 92_400 },
  owed: { USD: 600 },
  dueThisMonth: { UAH: 6120 },
  next: {
    id: 'db2',
    title: 'Кредитка Mono',
    at: NOW + 6 * DAY,
    amount: 1120,
    currency: 'UAH',
    overdue: false
  },
  closedCount: 2
}
