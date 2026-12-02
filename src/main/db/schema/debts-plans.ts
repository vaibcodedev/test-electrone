/** Finance: debts and financial plans. */

import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { PlanRate } from '../../../shared/domain/plans'
import { base } from './base'

/**
 * A debt (Фінанси › Борги): «Я винен» or «Мені винні», entered with its balance on `startAt`. The current balance is
 * never stored: start balance + `debt_entries` (shared/domain/debts → debtLedger).
 */
export const debts = sqliteTable('debts', {
  ...base,
  title: text().notNull(),
  direction: text().notNull().default('owe'),
  kind: text().notNull().default('plain'),
  currency: text().notNull().default('UAH'),
  startBalance: real().notNull(),
  startAt: integer().notNull(),
  dueAt: integer(),
  minPayment: real(),
  minPercent: real(),
  payDay: integer(),
  rate: real(),
  ratePeriod: text().notNull().default('year'),
  graceUntil: integer(),
  paymentsLeft: integer(),
  monthlyFee: real(),
  feeStopsEarly: integer({ mode: 'boolean' }).notNull().default(false),
  note: text().notNull().default(''),
  /** The payment of the month of `startAt` is inside `startBalance` (entered after paying). */
  startPaid: integer({ mode: 'boolean' }).notNull().default(false)
})

/** History of a debt: repayments, more borrowing, interest and fees, «Звірити залишок» (the bank's balance). */
export const debtEntries = sqliteTable(
  'debt_entries',
  {
    id: text().primaryKey(),
    debtId: text()
      .notNull()
      .references(() => debts.id, { onDelete: 'cascade' }),
    kind: text().notNull(),
    at: integer().notNull(),
    amount: real().notNull(),
    /** Repay: the interest / commission part of the payment (an expense). */
    charge: real(),
    /** Repay: how much of another currency it cost (UAH spent on a USD payment). */
    spent: real(),
    spentCurrency: text(),
    /** yyyy-mm the payment counts for (the month's required payment). */
    forMonth: text(),
    note: text().notNull().default(''),
    createdAt: integer().notNull(),
    updatedAt: integer().notNull()
  },
  (t) => [index('debt_entries_debt_idx').on(t.debtId, t.at)]
)

/**
 * A budget plan (Фінанси › Фінплани): only what the person asked for — the target, the months, the debts. Every number
 * of the answer is computed from the finances each time (shared/domain/plan-engine), never stored. `position` is the
 * priority: 0 gets free money first.
 */
export const finPlans = sqliteTable('fin_plans', {
  ...base,
  title: text().notNull(),
  kind: text().notNull().default('save'),
  amount: real(),
  currency: text().notNull().default('UAH'),
  /** yyyy-mm: the last month that counts. */
  deadline: text().notNull(),
  /** yyyy-mm: the first month money goes to it. */
  startMonth: text().notNull(),
  saved: real().notNull().default(0),
  cushionMonths: integer(),
  /** Payoff: chosen debt ids; null — every open «Я винен». */
  debtIds: text({ mode: 'json' }).$type<string[]>(),
  debtOrder: text().notNull().default('deadline'),
  note: text().notNull().default(''),
  position: real().notNull().default(0),
  /** The currency of `saved` (kept when the kind or currency changes). */
  savedCurrency: text(),
  /** When `saved` was last stated: contributions and payoff repayments recorded after it count on top of it. */
  savedAt: integer(),
  /** The last statement of `saved` was the app's (money paid fixed into it), not the person's: «Скасувати» caps it. */
  savedAuto: integer({ mode: 'boolean' }).notNull().default(false)
})

/** «Відкласти»: money put aside for a save or cushion plan — an allocation, never an expense. */
export const planContributions = sqliteTable(
  'plan_contributions',
  {
    id: text().primaryKey(),
    planId: text()
      .notNull()
      .references(() => finPlans.id, { onDelete: 'cascade' }),
    amount: real().notNull(),
    currency: text().notNull().default('UAH'),
    at: integer().notNull(),
    note: text().notNull().default(''),
    createdAt: integer().notNull(),
    updatedAt: integer().notNull()
  },
  (t) => [index('plan_contributions_plan_idx').on(t.planId, t.at)]
)

/** The assumptions every plan shares (one row, id 'main'): income forecast, margin, other spending, rates. */
export const planSettings = sqliteTable('plan_settings', {
  id: text().primaryKey(),
  baseCurrency: text().notNull().default('UAH'),
  incomeMode: text().notNull().default('median'),
  incomeOwn: real(),
  margin: real().notNull().default(0),
  rates: text({ mode: 'json' }).$type<PlanRate[]>().notNull().default([]),
  otherSpending: text({ mode: 'json' })
    .$type<{ currency: string; amount: number }[]>()
    .notNull()
    .default([]),
  /** «Гроші на витрати до кінця місяця» per currency; they count only in `inHandMonth` (yyyy-mm). */
  inHand: text({ mode: 'json' })
    .$type<{ currency: string; amount: number }[]>()
    .notNull()
    .default([]),
  inHandMonth: text(),
  /** When `inHand` was set: contributions recorded after it come off that money. */
  inHandAt: integer(),
  updatedAt: integer().notNull()
})
