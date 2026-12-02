/** Bid credits (Connects) ledger. */

import { z } from 'zod'
import { idSchema, timestampSchema } from '../common'

/* ───────────── Bid credits (Connects) ledger ───────────── */

export const CREDIT_KINDS = ['purchase', 'bonus', 'refund', 'adjust'] as const

export type CreditKind = (typeof CREDIT_KINDS)[number]

export const creditTxInputSchema = z.object({
  platformId: idSchema,
  kind: z.enum(CREDIT_KINDS).default('purchase'),
  /** Credits added (negative only for "adjust"). */
  amount: z.number().int().min(-100_000).max(100_000),
  /** Money paid for a purchase, in platform currency. */
  cost: z.number().min(0).max(100_000).default(0),
  at: timestampSchema,
  note: z.string().max(1000).default('')
})

export type CreditTxInput = z.input<typeof creditTxInputSchema>

export interface CreditTx {
  id: string
  platformId: string
  kind: CreditKind
  amount: number
  cost: number
  at: number
  note: string
  createdAt: number
}

export interface CreditsSummary {
  platformId: string
  purchased: number
  bonus: number
  refunded: number
  spent: number
  balance: number
  moneySpent: number
  /** moneySpent / purchased. */
  avgCreditPrice: number | null
  contracts: number
  /** Money spent on credits for proposals ÷ contracts won. */
  costPerContract: number | null
  /** Credits spent ÷ contracts won. */
  creditsPerContract: number | null
}
