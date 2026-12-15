/** Фінанси in a phone snapshot: month totals, records and the derived numbers Vault counted. */
import { z } from 'zod'
import { id, money, num, str, ts } from './fields'
import {
  debtEntrySchema,
  livingMonthSchema,
  platformBalanceSchema,
  withdrawalSchema
} from './sections-money'

/**
 * What was added or changed on the phone and is counted in the numbers next to it before Vault has it. Filled on the
 * phone (src/mobile/model/pending-money.ts) over the snapshot; Vault never sends it. Counts are of phone entries.
 */
const changed = z.boolean()

/** Totals of one month as the Фінанси pages count them (MonthReport). */
export const financeMonthSchema = z.object({
  /** yyyy-mm */
  month: str,
  incomeTotal: money,
  /** Contract payments, net of the platform fee. */
  contracts: money,
  otherIncome: money,
  expenses: money,
  creditPurchases: money,
  profit: money,
  expensesByCategory: z.array(z.object({ category: str, amount: num, currency: str })),
  /** Phone entries in the income and in the expenses above; `changed` — a change of a month's record waits. */
  pending: z.object({ income: num, expenses: num, changed }).optional(),
  /**
   * The month as one number each in the base currency, at the rate of each operation's day (Vault's MonthReport
   * `inBase`); `unrated` — amounts whose rate is not known yet, never in the numbers. Older snapshots have none.
   */
  inBase: z
    .object({
      base: str,
      income: num,
      spent: num,
      profit: num,
      unrated: z.object({ income: money, spent: money }),
      /** «Витрати за категоріями» in the base, biggest first; missing in older snapshots. */
      byCategory: z.array(z.object({ category: str, total: num })).optional()
    })
    .optional()
})

/**
 * One occurrence of a regular income in a month, as Vault's `regularIncomeMonth` has it: expected on `dueAt`, received
 * or not (`amount` / `currency` — what the received record says; it may have been edited).
 */
export const regularOccurrenceSchema = z.object({
  /** yyyy-mm (monthly) or yyyy-mm-dd (weekly, daily): what «Отримано» is marked for. */
  key: str,
  dueAt: ts,
  received: z.boolean(),
  amount: num.nullable(),
  currency: str.nullable()
})

export const incomeSchema = z.object({
  months: z.array(financeMonthSchema),
  /** Other income (one-off and regular ones marked «Отримано»). */
  other: z.array(
    z.object({ id, title: str, amount: num, currency: str, kind: str, at: ts, note: str })
  ),
  /** «Регулярні доходи»: when each is expected. Older snapshots have none. */
  regular: z
    .array(
      z.object({
        id,
        updatedAt: ts,
        title: str,
        amount: num,
        currency: str,
        kind: str,
        /** month | week | day */
        period: str,
        day: num,
        weekday: num,
        everyWeeks: num,
        weekdaysOnly: z.boolean(),
        active: z.boolean(),
        startedAt: ts.nullable(),
        note: str,
        /** The chosen month's occurrences (the phone fills them from `regularMonths`; Vault leaves them out here). */
        occurrences: z.array(regularOccurrenceSchema).optional()
      })
    )
    .optional(),
  /** «Регулярні доходи на <місяць>» of each month in `months`, as Vault's page counts them (`regularIncomeMonth`). */
  regularMonths: z
    .array(
      z.object({
        /** yyyy-mm */
        month: str,
        rows: z.array(regularOccurrenceSchema.extend({ id }))
      })
    )
    .optional(),
  /** Paid contract payments with the platform fee applied. */
  contracts: z.array(
    z.object({
      id,
      projectTitle: str,
      clientName: str.nullable(),
      platformName: str.nullable(),
      gross: num,
      fee: num,
      net: num,
      currency: str,
      paidAt: ts
    })
  ),
  /** «Виплати з платформ» of the record months, newest first. Older snapshots have none. */
  withdrawals: z.array(withdrawalSchema).optional(),
  /** «Гроші на платформах» (platforms of the CRM, not archived, not direct orders). Older snapshots have none. */
  platforms: z.array(platformBalanceSchema).optional(),
  /**
   * The bank's latest rates against UAH (selling and buying), for the rate of a new withdrawal when no earlier one of the
   * pair has it. Not while «Підтягувати курси автоматично» is off; older snapshots have none.
   */
  rates: z.array(z.object({ currency: str, sell: num, buy: num })).optional()
})

export const expensesSchema = z.object({
  months: z.array(financeMonthSchema),
  items: z.array(
    z.object({
      id,
      title: str,
      amount: num,
      currency: str,
      category: str,
      at: ts,
      note: str,
      /** Paid as a regular payment. */
      regular: z.boolean(),
      /** Interest or a fee of a debt (read-only in Vault). */
      debt: z.boolean()
    })
  ),
  /** «Регулярні платежі». */
  regular: z.array(
    z.object({
      id,
      title: str,
      amount: num,
      currency: str,
      /** monthly | yearly */
      period: str,
      billingDay: num,
      billingMonth: num,
      category: str,
      active: z.boolean(),
      essential: z.boolean(),
      /** false — «Платить клієнт»: counted in no total. */
      ownExpense: z.boolean(),
      note: str,
      /** For «Редагувати» on the phone; older snapshots have none (no editing then). */
      updatedAt: ts.optional(),
      startedAt: ts.nullable().optional(),
      /** The chosen month's row (the phone fills these from `regularMonths`; Vault leaves them out here). */
      dueAt: ts.optional(),
      paid: z.boolean().optional(),
      paidAmount: num.nullable().optional(),
      /** Not in the chosen month's list (the phone sets it there, to find and change it; Vault never sends it). */
      offMonth: z.boolean().optional()
    })
  ),
  /**
   * «Регулярні платежі на <місяць>» of each month in `months`, as Vault's page counts them (`subscriptionMonth`: due
   * that month, a switched-off one only when paid for it). Older snapshots have none: the phone works it out roughly.
   */
  regularMonths: z
    .array(
      z.object({
        /** yyyy-mm */
        month: str,
        rows: z.array(z.object({ id, dueAt: ts, paid: z.boolean(), paidAmount: num.nullable() }))
      })
    )
    .optional(),
  /** «На життя» of each month in `months` (Vault's `finance.living`). Older snapshots have none. */
  living: z.array(livingMonthSchema).optional()
})

export const debtsSchema = z.object({
  summary: z.object({
    count: num,
    owe: money,
    owed: money,
    dueThisMonth: money,
    next: z
      .object({ title: str, at: ts, amount: num.nullable(), currency: str, overdue: z.boolean() })
      .nullable(),
    /** Phone entries in «Я винен», «Мені винні» and «Цього місяця» above (`changed` — a debt's terms wait). */
    pending: z.object({ owe: num, owed: num, due: num, changed }).optional()
  }),
  items: z.array(
    z.object({
      id,
      updatedAt: ts,
      title: str,
      /** owe — «Я винен»; owed — «Мені винні». */
      direction: str,
      kind: str,
      currency: str,
      /** Derived from the history; negative — overpaid. */
      balance: num,
      startBalance: num,
      /** open | closed */
      status: str,
      closedAt: ts.nullable(),
      dueAt: ts.nullable(),
      payDay: num.nullable(),
      rate: num.nullable(),
      ratePeriod: str,
      minPayment: num.nullable(),
      required: num.nullable(),
      paidThisMonth: num,
      nextDueAt: ts.nullable(),
      overdue: z.object({ at: ts, what: str }).nullable(),
      charged: num,
      note: str,
      /** The rest of the terms, for «Редагувати» on the phone. Older snapshots have none: no editing then. */
      minPercent: num.nullable().optional(),
      graceUntil: ts.nullable().optional(),
      paymentsLeft: num.nullable().optional(),
      monthlyFee: num.nullable().optional(),
      feeStopsEarly: z.boolean().optional(),
      /** The history, newest first (DEBT_HISTORY_MAX at most). Older snapshots have none. */
      history: z.array(debtEntrySchema).optional(),
      /** Repayments made on the phone in the balance above; `changed` — one that can't be counted, or new terms. */
      pending: z.object({ repaid: num, changed }).optional()
    })
  )
})

export const plansSchema = z.object({
  /** The base currency of the forecast. */
  base: str,
  /** The first month whose free money is below 0. */
  deficit: z.object({ month: str, amount: num }).nullable(),
  items: z.array(
    z.object({
      id,
      updatedAt: ts,
      title: str,
      kind: str,
      note: str,
      currency: str,
      start: str,
      deadline: str,
      /** fits | late | … (PlanStatus). */
      status: str,
      problem: str.nullable(),
      target: num,
      saved: num,
      need: num,
      monthly: num,
      shortfall: num,
      reachedAt: str.nullable(),
      month: z.object({ month: str, plan: num, done: num, rest: num, behind: num }).nullable(),
      /**
       * The plan's own question, for «Редагувати» on the phone (`target`, `start` and `saved` above are the forecast's).
       * Older snapshots have none: no editing then.
       */
      own: z
        .object({
          amount: num.nullable(),
          cushionMonths: num.nullable(),
          currency: str,
          startMonth: str,
          debtOrder: str
        })
        .optional(),
      /** Money put aside on the phone in `saved`; `changed` — one in another currency, or a new question. */
      pending: z.object({ saved: num, changed }).optional()
    })
  )
})
