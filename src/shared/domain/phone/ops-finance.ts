/**
 * What the phone may add in Фінанси: income, an expense, a debt and its repayment, a finance plan and money put aside
 * for it. Each schema is the desktop's create schema (or a cut of it): the same limits, defaults and — in Vault — the
 * same rules (a repayment over the balance is refused unless `overpay`, interest is never an expense category).
 */
import { z } from 'zod'
import { idSchema, monthKeySchema, timestampSchema } from '../common'
import { DEBT_AMOUNT_MAX, debtInputSchema } from '../debts/schemas'
import { expenseInputSchema } from '../finance/expenses'
import { incomeInputSchema } from '../finance/income'
import { MAX } from '../limits'
import { planContributionInputSchema, planInputSchema } from '../plans/plan'

export const incomeCreateOp = incomeInputSchema
  .pick({ title: true, amount: true, currency: true, kind: true, at: true, note: true })
  .extend({ type: z.literal('income.create') })

/** A one-off expense (regular payments are marked paid on the computer). */
export const expenseCreateOp = expenseInputSchema
  .pick({ title: true, amount: true, currency: true, category: true, at: true, note: true })
  .extend({ type: z.literal('expense.create') })

export const debtCreateOp = debtInputSchema.extend({ type: z.literal('debt.create') })

/**
 * «Погашення» of a debt. Left out `charge` / `forMonth` — what the desktop form puts there: an installment's monthly
 * commission once a month, the month of the payment for a debt with monthly payments.
 */
export const debtRepayOp = z.object({
  type: z.literal('debt.repay'),
  debtId: idSchema,
  amount: z.number().min(0).max(DEBT_AMOUNT_MAX),
  at: timestampSchema,
  charge: z.number().min(0).max(DEBT_AMOUNT_MAX).nullable().optional(),
  forMonth: monthKeySchema.nullable().optional(),
  note: z.string().max(MAX.line).default(''),
  /** Keep a repayment bigger than the balance as an overpayment (otherwise Vault refuses it). */
  overpay: z.boolean().default(false)
})

/** A plan; a payoff plan covers every open «Я винен» debt (choosing debts is done on the computer). */
export const planCreateOp = planInputSchema
  .pick({
    title: true,
    kind: true,
    amount: true,
    currency: true,
    deadline: true,
    startMonth: true,
    saved: true,
    cushionMonths: true,
    debtOrder: true,
    note: true
  })
  .extend({ type: z.literal('plan.create') })

/** «Відкласти» on a save or cushion plan. */
export const planContributeOp = planContributionInputSchema.extend({
  type: z.literal('plan.contribute')
})
