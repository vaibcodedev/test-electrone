/** Finance, debts and financial plans. */

import type {
  Debt,
  DebtEntry,
  DebtEntryInput,
  DebtEntryPatch,
  DebtEntryRow,
  DebtInput,
  DebtListQuery,
  DebtPatch,
  DebtSummary
} from '../domain/debts'
import type {
  Expense,
  ExpenseInput,
  ExpensePatch,
  FinanceOverview,
  FinanceOverviewQuery,
  IncomeRow,
  MonthReport,
  Subscription,
  SubscriptionInput,
  SubscriptionMonthRow,
  SubscriptionPatch,
  Withdrawal,
  WithdrawalInput,
  WithdrawalPatch,
  Income,
  IncomeInput,
  IncomePatch,
  RegularIncome,
  RegularIncomeInput,
  RegularIncomePatch,
  RegularIncomeMonthRow,
  LivingLimit,
  LivingLimitInput,
  LivingLimitPatch,
  LivingMonth
} from '../domain/finance'
import type {
  CashBalance,
  CashBalanceInput,
  CashBalancePatch,
  Plan,
  PlanContext,
  PlanContribution,
  PlanContributionInput,
  PlanContributionPatch,
  PlanInput,
  PlanListQuery,
  PlanPatch,
  PlanSettings,
  PlanSettingsPatch
} from '../domain/plans'

export interface FinanceApi {
  /** `{ month }` (yyyy-mm) older than the last 12 months moves the chart window to end with it. */
  overview(args?: FinanceOverviewQuery): Promise<FinanceOverview>
  month(args: { month: string }): Promise<MonthReport>
  income(args: { from: number; to: number }): Promise<IncomeRow[]>
  subscriptions(): Promise<Subscription[]>
  subscriptionMonth(args: { month: string }): Promise<SubscriptionMonthRow[]>
  createSubscription(input: SubscriptionInput): Promise<Subscription>
  updateSubscription(args: { id: string; patch: SubscriptionPatch }): Promise<Subscription>
  removeSubscription(id: string): Promise<void>
  /** Marks a subscription paid for the month (creates an expense) or unpaid (removes it). */
  setSubscriptionPaid(args: {
    id: string
    month: string
    paid: boolean
    amount?: number
  }): Promise<void>
  expenses(args: { from: number; to: number }): Promise<Expense[]>
  createExpense(input: ExpenseInput): Promise<Expense>
  updateExpense(args: { id: string; patch: ExpensePatch }): Promise<Expense>
  removeExpense(id: string): Promise<void>
  withdrawals(args?: { from?: number; to?: number }): Promise<Withdrawal[]>
  createWithdrawal(input: WithdrawalInput): Promise<Withdrawal>
  updateWithdrawal(args: { id: string; patch: WithdrawalPatch }): Promise<Withdrawal>
  removeWithdrawal(id: string): Promise<void>

  /** Other income (not contracts) dated in [from, to]: one-off and the regular ones marked «Отримано». */
  incomes(args: { from: number; to: number }): Promise<Income[]>
  createIncome(input: IncomeInput): Promise<Income>
  updateIncome(args: { id: string; patch: IncomePatch }): Promise<Income>
  removeIncome(id: string): Promise<void>
  regularIncomes(): Promise<RegularIncome[]>
  regularIncomeMonth(args: { month: string }): Promise<RegularIncomeMonthRow[]>
  createRegularIncome(input: RegularIncomeInput): Promise<RegularIncome>
  updateRegularIncome(args: { id: string; patch: RegularIncomePatch }): Promise<RegularIncome>
  /** Removes the template; incomes already received stay in history. */
  removeRegularIncome(id: string): Promise<void>
  /**
   * «Отримано» for one occurrence (creates one income, never two) or not (removes it). `key` — the row's key: yyyy-mm
   * for a monthly income, the scheduled yyyy-mm-dd for a weekly or daily one.
   */
  setRegularIncomeReceived(args: {
    id: string
    key: string
    received: boolean
    amount?: number
  }): Promise<void>

  /** «На життя»: the monthly limits, one per category and currency. */
  livingLimits(): Promise<LivingLimit[]>
  /** The month's spending against the limits (regular payments excluded). */
  living(args: { month: string }): Promise<LivingMonth>
  createLivingLimit(input: LivingLimitInput): Promise<LivingLimit>
  updateLivingLimit(args: { id: string; patch: LivingLimitPatch }): Promise<LivingLimit>
  removeLivingLimit(id: string): Promise<void>
}

/** Фінанси › Борги: debts with their history; the balance is always derived from it. */
export interface DebtsApi {
  /** Open debts by default (`status`), the nearest payment first; paged. */
  list(query?: DebtListQuery): Promise<Debt[]>
  get(id: string): Promise<Debt | null>
  /** Totals of open debts per direction and currency, unpaid this month, the nearest payment. */
  summary(): Promise<DebtSummary>
  /** The history, newest first, with the balance after each entry. */
  history(id: string): Promise<DebtEntryRow[]>
  create(input: DebtInput): Promise<Debt>
  update(args: { id: string; patch: DebtPatch }): Promise<Debt>
  /** To the trash with its history. */
  remove(id: string): Promise<void>
  /** `overpay` — a repayment bigger than the balance is kept as an overpayment (otherwise refused). */
  addEntry(input: DebtEntryInput & { overpay?: boolean }): Promise<DebtEntry>
  updateEntry(args: { id: string; patch: DebtEntryPatch; overpay?: boolean }): Promise<DebtEntry>
  removeEntry(id: string): Promise<void>
}

/**
 * Фінанси › Фінплани: plans store only what was asked; `context` hands the engine (shared/domain/plan-engine) the
 * finances it counts from — the renderer computes the answer, main never stores it.
 */
export interface PlansApi {
  /** By priority (the first gets free money first); paged. */
  list(query?: PlanListQuery): Promise<Plan[]>
  get(id: string): Promise<Plan | null>
  create(input: PlanInput): Promise<Plan>
  update(args: { id: string; patch: PlanPatch }): Promise<Plan>
  /** To the trash. */
  remove(id: string): Promise<void>
  /** New priority order: every live plan id, the first first. */
  reorder(ids: string[]): Promise<void>
  /**
   * «Відкласти» on a save or cushion plan: money put aside (an allocation, not an expense). A payoff plan pays through
   * `debts.addEntry`.
   */
  contribute(input: PlanContributionInput): Promise<PlanContribution>
  updateContribution(args: { id: string; patch: PlanContributionPatch }): Promise<PlanContribution>
  removeContribution(id: string): Promise<void>
  /**
   * Everything the forecast needs: plans with their contributions, income history, payments, limits, debts and their
   * repayments, rates, balances.
   */
  context(): Promise<PlanContext>
  assumptions(): Promise<PlanSettings>
  setAssumptions(patch: PlanSettingsPatch): Promise<PlanSettings>
  /** «Скільки є зараз»: balances by hand, never counted toward a plan by themselves. */
  balances(): Promise<CashBalance[]>
  createBalance(input: CashBalanceInput): Promise<CashBalance>
  updateBalance(args: { id: string; patch: CashBalancePatch }): Promise<CashBalance>
  removeBalance(id: string): Promise<void>
}
