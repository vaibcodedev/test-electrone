/**
 * Фінанси › Фінплани: budget plans — save an amount by a month, pay off debts by a month, a cushion. A plan stores only
 * what the person asked for; every number of the answer is computed (`plan-engine.ts`, pure and shared), never stored
 * and never produced by AI. The assumptions every plan shares (income forecast mode, safety margin, other spending,
 * exchange rates, money in hand for the rest of the month) live in one settings row; «Скільки є зараз» balances are a
 * plain list that is never counted toward a plan by itself.
 */

export type { PlanDebt, PlanContext, PlanRepayment } from './context'
export { monthOf, addMonths, monthDiff, monthEnd } from './months'
export {
  PLAN_KINDS,
  PLAN_KIND_LABEL,
  DEBT_ORDERS,
  INCOME_MODES,
  PLAN_AMOUNT_MAX,
  CUSHION_MONTHS_MAX,
  HISTORY_MONTHS,
  HISTORY_MIN,
  PLAN_HORIZON,
  latestDeadline,
  TOO_FAR,
  monthSchema,
  planInputSchema,
  planPatchSchema,
  planCurrency,
  planContributionInputSchema,
  planContributionPatchSchema,
  planListQuerySchema,
  planProblem
} from './plan'
export type {
  PlanKind,
  DebtOrder,
  IncomeMode,
  PlanInput,
  PlanPatch,
  Plan,
  PlanContributionInput,
  PlanContributionPatch,
  PlanContribution,
  PlanListQuery
} from './plan'
export {
  planRateSchema,
  planSettingsSchema,
  planSettingsPatchSchema,
  DEFAULT_PLAN_SETTINGS,
  inHandOf,
  cashBalanceInputSchema,
  cashBalancePatchSchema
} from './settings'
export type {
  PlanRate,
  PlanSettings,
  PlanSettingsPatch,
  CashBalanceInput,
  CashBalancePatch,
  CashBalance
} from './settings'
