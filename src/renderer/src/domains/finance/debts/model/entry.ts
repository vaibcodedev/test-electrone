import type { Debt } from '@shared/domain/debts'

export const noonToday = (): number => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime()
}

/** A debt with a monthly payment: its repayments count for a month (stage 4 compares them with the plan). */
export const hasMonthly = (d: Debt): boolean =>
  d.kind === 'card' || d.kind === 'installment' || d.minPayment !== null

export type Overpay = 'close' | 'keep'
