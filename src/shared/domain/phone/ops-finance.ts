/**
 * What the phone may add in Фінанси: income, an expense, a debt and its repayment, a finance plan and money put aside
 * for it. Each schema is the desktop's create schema (or a cut of it): the same limits, defaults and — in Vault — the
 * same rules (a repayment over the balance is refused unless `overpay`, interest is never an expense category).
 */
import { z } from 'zod'
import { idSchema, monthKeySchema, timestampSchema } from '../common'
import { CURRENCIES } from '../crm'
import { DEBT_AMOUNT_MAX, debtEntryInputSchema, debtInputSchema } from '../debts/schemas'
import { expenseInputSchema } from '../finance/expenses'
import { incomeInputSchema, regularIncomeInputSchema } from '../finance/income'
import { OCCURRENCE_KEY_RE } from '../finance/regular-schedule'
import { withdrawalInputSchema } from '../finance/report'
import { subscriptionInputSchema } from '../finance/subscriptions'
import { MAX } from '../limits'
import { planContributionInputSchema, planInputSchema } from '../plans/plan'
import { webUrl } from './ops-records'

export const incomeCreateOp = incomeInputSchema
  .pick({ title: true, amount: true, currency: true, kind: true, at: true, note: true })
  .extend({ type: z.literal('income.create') })

/** A regular income (salary): monthly on a day, weekly on a weekday every N weeks, or daily (weekdays only). */
export const regularIncomeCreateOp = regularIncomeInputSchema
  .pick({
    title: true,
    amount: true,
    currency: true,
    kind: true,
    period: true,
    day: true,
    weekday: true,
    everyWeeks: true,
    weekdaysOnly: true,
    startedAt: true,
    note: true
  })
  .extend({ type: z.literal('regular-income.create') })

/**
 * «Отримано» for one occurrence of a regular income: `amount` — what came, `currency` — the income's currency as the
 * phone saw it (Vault refuses when it was changed since). Only marks: a mark is taken off on the computer (that
 * removes the income), and one already there stays as the computer has it.
 */
export const regularIncomeReceiveOp = z.object({
  type: z.literal('regular-income.receive'),
  id: idSchema,
  key: z.string().regex(OCCURRENCE_KEY_RE, 'Місяць або день виплати'),
  amount: incomeInputSchema.shape.amount,
  currency: z.enum(CURRENCIES)
})

/** «Оплачено» for a regular payment in a month: as `regular-income.receive`, an expense of the payment. */
export const subscriptionPayOp = z.object({
  type: z.literal('subscription.pay'),
  id: idSchema,
  month: monthKeySchema,
  amount: expenseInputSchema.shape.amount,
  currency: z.enum(CURRENCIES)
})

/**
 * A regular payment, as the desktop's «Новий регулярний платіж». `startedAt` is required: the phone sends the day it
 * was added (never earlier), so a payment added after this month's billing day starts next month and is not overdue
 * for a day that was gone before it existed (`billingDayIn`).
 */
export const subscriptionFields = subscriptionInputSchema
  .pick({
    title: true,
    amount: true,
    currency: true,
    period: true,
    billingDay: true,
    billingMonth: true,
    category: true,
    note: true,
    ownExpense: true,
    essential: true
  })
  .extend({ startedAt: timestampSchema, url: webUrl.default('') })

const positive = <T extends { amount: number }>(v: T): boolean => v.amount > 0
const POSITIVE = { error: 'Вкажіть суму більше 0', path: ['amount'] }

export const subscriptionCreateOp = subscriptionFields
  .extend({ type: z.literal('subscription.create') })
  .strict()
  .refine(positive, POSITIVE)

/**
 * A withdrawal from a platform («Виплати з платформ»): what left it, the fee, the rate and what came. The desktop
 * dialog's rules: a sum over 0, a fee not over it, a rate over 0 between two currencies (Vault takes 1 for one
 * currency); an empty «Фактично надійшло» — Vault counts (amount − fee) × rate.
 */
export const withdrawalCreateOp = withdrawalInputSchema
  .pick({
    platformId: true,
    amount: true,
    currency: true,
    fee: true,
    rate: true,
    receivedCurrency: true,
    received: true,
    method: true,
    at: true,
    note: true
  })
  .extend({ type: z.literal('withdrawal.create') })
  .strict()
  .refine(positive, POSITIVE)
  .refine((w) => w.fee <= w.amount, { error: 'Комісія більша за суму виплати', path: ['fee'] })
  .refine((w) => w.currency === w.receivedCurrency || w.rate > 0, {
    error: 'Курс має бути більше 0',
    path: ['rate']
  })

/** Entries of a debt's history the phone adds besides «Погашення»: as the desktop's «Ще позичив» / «Нараховано відсотки». */
export const DEBT_ENTRY_PHONE_KINDS = ['borrow', 'interest'] as const

export const debtEntryOp = z
  .object({
    type: z.literal('debt.entry'),
    debtId: idSchema,
    kind: z.enum(DEBT_ENTRY_PHONE_KINDS),
    amount: debtEntryInputSchema.shape.amount,
    at: timestampSchema,
    note: debtEntryInputSchema.shape.note
  })
  .strict()
  .refine(positive, POSITIVE)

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
