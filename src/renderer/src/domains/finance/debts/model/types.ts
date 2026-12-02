import { type DebtInput } from '@shared/domain/debts'

/** What the terms form edits: the debt's own fields (the dialog's state or a stored debt). */
export type DebtTermsValue = Pick<
  Required<DebtInput>,
  | 'direction'
  | 'kind'
  | 'currency'
  | 'startAt'
  | 'dueAt'
  | 'minPayment'
  | 'minPercent'
  | 'payDay'
  | 'rate'
  | 'ratePeriod'
  | 'graceUntil'
  | 'paymentsLeft'
  | 'monthlyFee'
  | 'feeStopsEarly'
  | 'startPaid'
> & { startBalance: number | null }
