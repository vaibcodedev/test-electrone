/**
 * Фінплани engine: a pure month-by-month cash model shared by main and the renderer. The code computes every number;
 * nothing here is guessed by AI. All results are approximate («≈»): banks count interest daily, rates move.
 *
 * One month (starting with the current one):
 *   income   = regular incomes as they are + the forecast of the rest (median of 6 full months / last month / own sum);
 *   − regular payments (a yearly one whole in its billing month: a shortfall then is put aside earlier, as any known one)
 *   − living limits − other monthly spending (set by the person) − required debt payments
 *   (+ this month only: «Гроші на витрати до кінця місяця», up to what the month is short of — never more)
 *   = free money. Every currency is its own pool first: income in a currency covers what is due in the same currency
 *   without conversion; a shortfall in a foreign currency is bought with the base one (buying rate), a shortfall in the
 *   base one is covered by selling foreign surplus (selling rate).
 * Free money first covers earlier months' shortfall and puts aside for a known later one; then the safety margin takes
 * its part (a reserve, not a bill: it never makes or deepens a shortfall), and the rest goes to the plans by priority:
 * each takes its even share (what is left ÷ months left), the money one plan took is never offered to the next. A payoff
 * plan's «Уже відкладено» goes into its debts in its first month, outside the month's money; then it sends a constant
 * extra on top of the minimum payments, debt by debt in the chosen order; a closed debt stops needing its minimum, which
 * frees money in the months after.
 *
 * Fact against plan (stage 4). An answer is never stored, so what a plan «asked» in a past month is unknown and is not
 * reconstructed: past months show only what was recorded — «Відкласти» (contributions) and repayments in Борги. The
 * plan exists for the current month and ahead, counted from today's facts:
 *  - «Уже відкладено» is a statement as of `savedAt`: contributions recorded after it add to it; for a payoff plan the
 *    repayments of its debts recorded after it are taken from it (the money went into the debts, whichever page recorded
 *    it — a payment from other money is counted as from it until the person states the field again: never optimistic).
 *    It keeps its own currency and is converted at the rates (selling it, then buying the target's currency).
 *  - The current month is planned from where it started: its share is counted on what was put aside before it, and what
 *    was already put aside (or paid on the plan's debts beyond the required payments) in it pays that share — it is
 *    never asked again, and it never was part of the month's money (only what is still ahead is), so no other plan can
 *    take it. Behind = the share still missing after what was put aside and what the rest of the month can give; the
 *    later months then ask more (the new monthly), or the plan doesn't fit and the options offer a new deadline.
 *  - An installment with neither a payment nor a number of payments has no known monthly payment: nothing is counted
 *    until one of them is set (like a missing rate) — guessing either way could be optimistic.
 */

export { forecastPlans } from './forecast'
export { forecastIncome, livingSuggestions, otherSuggestions } from './income'
export type { IncomeForecast, LivingSuggestion, OtherSuggestion } from './income'
export { planOptions } from './options'
export type { PlanOptions } from './options'
export { inHandLeftNow } from './prepare'
export type { ResolvedRate } from './rates'
export type {
  PlanStatus,
  PlanEvent,
  ForecastMonth,
  PlanDebtResult,
  PlanBreakdown,
  PlanResult,
  PlanForecast
} from './results'
export { planPot } from './saved'
export { HORIZON_MAX } from './util'
