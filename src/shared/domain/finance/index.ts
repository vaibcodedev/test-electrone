/**
 * Personal finance around freelancing: income (net of platform fees, derived from contract payments) and other
 * income (one-off and regular — monthly, weekly or daily — marked «Отримано» per occurrence), regular payments (`subscriptions` in code) with a
 * per-month paid checklist, one-off expenses, «На життя» limits per category, withdrawals with FX.
 */

export {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_INPUT_CATEGORIES,
  expenseInputSchema,
  expensePatchSchema
} from './expenses'
export type {
  ExpenseCategory,
  ExpenseInputCategory,
  ExpenseInput,
  ExpensePatch,
  Expense
} from './expenses'
export {
  INCOME_KINDS,
  INCOME_KIND_LABEL,
  incomeInputSchema,
  incomePatchSchema,
  regularIncomeInputSchema,
  regularIncomePatchSchema
} from './income'
export {
  REGULAR_PERIODS,
  REGULAR_PERIOD_LABEL,
  WEEKDAYS,
  MAX_EVERY_WEEKS,
  OCCURRENCE_KEY_RE,
  dueInMonth,
  regularOccurrences,
  occurrenceMonth,
  occurrenceDue,
  isOccurrence,
  monthlyAverage,
  scheduleLabel
} from './regular-schedule'
export type { RegularPeriod, RegularSchedule, RegularOccurrence } from './regular-schedule'
export type {
  IncomeKind,
  IncomeInput,
  IncomePatch,
  Income,
  RegularIncomeInput,
  RegularIncomePatch,
  RegularIncome,
  RegularIncomeMonthRow
} from './income'
export {
  LIVING_CATEGORIES,
  isLivingCategory,
  livingLimitInputSchema,
  livingLimitPatchSchema,
  livingBudget,
  livingRows
} from './living'
export type {
  LivingCategory,
  LivingLimitInput,
  LivingLimitPatch,
  LivingLimit,
  LivingRow,
  LivingMonth
} from './living'
export {
  withdrawalInputSchema,
  withdrawalPatchSchema,
  monthQuerySchema,
  financeOverviewQuerySchema,
  rateCalcSchema,
  RATE_PERCENT_MAX,
  calculateRate
} from './report'
export type {
  WithdrawalInput,
  WithdrawalPatch,
  Withdrawal,
  IncomeRow,
  MoneyByCurrency,
  MonthReport,
  MonthInBase,
  MonthQuery,
  FinanceOverviewQuery,
  FinanceOverview,
  RateCalcInput,
  RateCalcResult
} from './report'
export {
  SUBSCRIPTION_PERIODS,
  subscriptionInputSchema,
  subscriptionPatchSchema,
  nextBillingAt,
  billingDayIn
} from './subscriptions'
export type {
  SubscriptionPeriod,
  SubscriptionInput,
  SubscriptionPatch,
  Subscription,
  SubscriptionCredential,
  SubscriptionMonthRow
} from './subscriptions'
export {
  RateBook,
  BaseTally,
  basePlus,
  baseMinus,
  dayRate,
  emptyBase,
  hasForeign,
  hasPending,
  isEmptyBase,
  localDay
} from './convert'
export type { BaseMoney, BasePart, RateSide, RecordRate, RowInBase } from './convert'
