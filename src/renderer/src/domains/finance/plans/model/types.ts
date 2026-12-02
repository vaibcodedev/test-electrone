import type { Currency } from '@shared/domain/crm'
import { type PlanInput, type PlanContribution, type PlanRepayment } from '@shared/domain/plans'
import { type PlanAiPreview } from '@shared/domain/plan-ai'

export interface Request {
  open: boolean
  preview: PlanAiPreview | null
  sending: boolean
  error: string | null
}

/** One recorded fact: a contribution, or a repayment of one of the plan's debts. */
export interface FactRow {
  id: string
  at: number
  amount: number
  currency: Currency
  title: string
  detail: string | null
  /** Before «Уже відкладено» was last stated: already inside that figure. */
  inSaved: boolean
  contribution?: PlanContribution
  repayment?: PlanRepayment
}

/** What the plan form edits (the dialog's state or a stored plan). */
export type PlanFieldsValue = Required<
  Pick<
    PlanInput,
    | 'kind'
    | 'amount'
    | 'currency'
    | 'deadline'
    | 'startMonth'
    | 'saved'
    | 'savedCurrency'
    | 'cushionMonths'
    | 'debtIds'
    | 'debtOrder'
  >
>
