/**
 * Personal finance around freelancing: income (net of platform fees, derived from contract payments) and other
 * income (one-off and regular, marked «Отримано» per month), regular payments (`subscriptions` in code) with a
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
  regularIncomePatchSchema,
  dueInMonth,
  regularIncomeExpected
} from './income'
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
  calculateRate
} from './report'
export type {
  WithdrawalInput,
  WithdrawalPatch,
  Withdrawal,
  IncomeRow,
  MoneyByCurrency,
  MonthReport,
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
  nextBillingAt
} from './subscriptions'
export type {
  SubscriptionPeriod,
  SubscriptionInput,
  SubscriptionPatch,
  Subscription,
  SubscriptionCredential,
  SubscriptionMonthRow
} from './subscriptions'
