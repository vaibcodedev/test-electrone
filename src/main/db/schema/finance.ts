/** Finance: regular payments, income, spending, withdrawals, balances. */

import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/* ───────────── Finance ───────────── */

export const subscriptions = sqliteTable('subscriptions', {
  id: text().primaryKey(),
  title: text().notNull(),
  amount: real().notNull(),
  currency: text().notNull().default('USD'),
  period: text().notNull().default('monthly'),
  billingDay: integer().notNull().default(1),
  billingMonth: integer().notNull().default(0),
  category: text().notNull().default('subscription'),
  url: text().notNull().default(''),
  note: text().notNull().default(''),
  active: integer({ mode: 'boolean' }).notNull().default(true),
  startedAt: integer(),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull(),
  /** false = a client pays it (their server, hosting): out of every expense total, still on the list and calendar. */
  ownExpense: integer({ mode: 'boolean' }).notNull().default(true),
  /** «Обов’язковий» (rent, phone) vs one that could be cut; old rows count as essential. */
  essential: integer({ mode: 'boolean' }).notNull().default(true)
})

/**
 * Income besides contract payments (salary, a side job, a gift, a sale): entered once, or created by marking a
 * regular income «Отримано» for a month (`regularId`). Contract payments never land here.
 */
export const incomes = sqliteTable(
  'incomes',
  {
    id: text().primaryKey(),
    title: text().notNull(),
    amount: real().notNull(),
    currency: text().notNull().default('UAH'),
    kind: text().notNull().default('other'),
    at: integer().notNull(),
    regularId: text(),
    /** yyyy-mm the regular income was received for (its date may be moved to another month). */
    regularMonth: text(),
    /**
     * Which occurrence it was received for: yyyy-mm for a monthly income, yyyy-mm-dd (the scheduled day) for a weekly
     * or daily one. One record per regular income and key, whatever the record's own date.
     */
    regularKey: text(),
    note: text().notNull().default(''),
    createdAt: integer().notNull(),
    updatedAt: integer().notNull(),
    /**
     * 1 unit of `currency` in `rateBase` on the record's day (convert.ts): fixed when written, or filled in later by
     * the rates service. null — not known yet; a trigger clears both when the currency or the date changes.
     */
    rateToBase: real(),
    rateBase: text()
  },
  (t) => [index('incomes_at_idx').on(t.at), index('incomes_regular_idx').on(t.regularId)]
)

/** A regular income template (salary on the 5th and the 20th = two of them; weekly; daily): expected, counted once received. */
export const regularIncomes = sqliteTable('regular_incomes', {
  id: text().primaryKey(),
  title: text().notNull(),
  amount: real().notNull(),
  currency: text().notNull().default('UAH'),
  kind: text().notNull().default('salary'),
  day: integer().notNull().default(1),
  active: integer({ mode: 'boolean' }).notNull().default(true),
  startedAt: integer(),
  note: text().notNull().default(''),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull(),
  /** month (on `day`) | week (on `weekday`, every `everyWeeks` weeks) | day (every day, or Mon–Fri). */
  period: text().notNull().default('month'),
  /** 0 = Sunday … 6 = Saturday, as Date.getDay(). */
  weekday: integer().notNull().default(1),
  everyWeeks: integer().notNull().default(1),
  weekdaysOnly: integer({ mode: 'boolean' }).notNull().default(false)
})

/** «На життя»: one monthly limit per expense category and currency, the same for every month. */
export const livingLimits = sqliteTable(
  'living_limits',
  {
    id: text().primaryKey(),
    category: text().notNull(),
    currency: text().notNull().default('UAH'),
    amount: real().notNull(),
    createdAt: integer().notNull(),
    updatedAt: integer().notNull()
  },
  (t) => [uniqueIndex('living_limits_category_currency').on(t.category, t.currency)]
)

export const expenses = sqliteTable(
  'expenses',
  {
    id: text().primaryKey(),
    title: text().notNull(),
    amount: real().notNull(),
    currency: text().notNull().default('USD'),
    category: text().notNull().default('other'),
    at: integer().notNull(),
    subscriptionId: text(),
    note: text().notNull().default(''),
    createdAt: integer().notNull(),
    /** yyyy-mm a regular payment was marked paid for (its date may be moved to another month); null — not one. */
    regularMonth: text(),
    /**
     * The mark of a payment a client paid (its «Враховувати в моїх витратах» was off when marked): never my expense.
     * Kept on the row, so switching the payment later never rewrites past months.
     */
    clientPaid: integer({ mode: 'boolean' }).notNull().default(false),
    /**
     * 1 unit of `currency` in `rateBase` on the record's day (convert.ts): fixed when written, or filled in later by
     * the rates service. null — not known yet; a trigger clears both when the currency or the date changes.
     */
    rateToBase: real(),
    rateBase: text()
  },
  (t) => [index('expenses_at_idx').on(t.at)]
)

export const withdrawals = sqliteTable(
  'withdrawals',
  {
    id: text().primaryKey(),
    platformId: text(),
    amount: real().notNull(),
    currency: text().notNull().default('USD'),
    fee: real().notNull().default(0),
    rate: real().notNull().default(1),
    receivedCurrency: text().notNull().default('UAH'),
    received: real().notNull().default(0),
    method: text().notNull().default(''),
    at: integer().notNull(),
    note: text().notNull().default(''),
    createdAt: integer().notNull()
  },
  (t) => [index('withdrawals_at_idx').on(t.at)]
)

/** «Скільки є зараз»: balances entered by hand (a card, cash). Never counted toward a plan by themselves. */
export const cashBalances = sqliteTable('cash_balances', {
  id: text().primaryKey(),
  name: text().notNull(),
  amount: real().notNull(),
  currency: text().notNull().default('UAH'),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull()
})
