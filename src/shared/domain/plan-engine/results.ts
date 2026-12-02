/** What the engine answers: statuses, months, plan results. */

import type { Currency } from '../crm'
import { type MoneyByCurrency } from '../finance'
import { type PlanContext, type PlanKind } from '../plans'
import type { IncomeForecast, LivingSuggestion, OtherSuggestion } from './income'
import type { ResolvedRate } from './rates'

/* ───────────── Results ───────────── */

export type PlanStatus =
  /** Reaches the target by the deadline. */
  | 'fits'
  /** Doesn't: options say what would. */
  | 'short'
  /** The deadline is already behind and the target isn't reached. */
  | 'past'
  /** Already reached (saved ≥ target). */
  | 'done'
  /** Payoff with no open debt to pay. */
  | 'nothing'
  /** The plan's own fields contradict each other (`planProblem`). */
  | 'invalid'
  /** A foreign currency has no rate: nothing is computed until it is set. */
  | 'needs-rate'
  /** An installment has neither a payment nor a number of payments: nothing is computed until one is set. */
  | 'needs-terms'

export interface PlanEvent {
  /** closed — paid off (frees its monthly payment); due — its due month; lump — a card's grace interest charged. */
  kind: 'closed' | 'due' | 'lump'
  debtId: string
  title: string
  currency: Currency
  /** closed: the monthly payment it no longer needs; due: what is required that month; lump: the interest charged. */
  amount: number
}

export interface ForecastMonth {
  month: string
  /** In the base currency (≈ at the selling rate for foreign money). */
  income: number
  regular: number
  living: number
  other: number
  debts: number
  /** «Гроші на витрати до кінця місяця» used this month (base): only what the month was short of. */
  inHand: number
  /** Lost on exchange: buying a foreign currency costs more than selling it gives (≤ 0). */
  exchange: number
  /** Free before the plans; negative — mandatory spending is bigger than income. */
  free: number
  /** Paid this month toward earlier months' shortfall: it comes before any plan. */
  covered: number
  /** Shortfall still uncovered after this month (carried to the next one). */
  owed: number
  /** Put aside this month for a shortfall of later months (known from the forecast); negative — spent on it. */
  reserve: number
  /** The safety margin taken: after the shortfalls, from what would go to the plans (≤ the margin, may be 0). */
  margin: number
  /**
   * What each plan got from the month's money (`base`, `native`) and, payoff only, from its «Уже відкладено» (`saved`,
   * base — never part of the month's money). `done` — the current month only: already put aside in it (native; payoff:
   * paid beyond the required payments, base) — outside the month's money too.
   */
  plans: {
    id: string
    available: number
    base: number
    native: number
    saved: number
    done: number
  }[]
  /** Free money no plan took. */
  left: number
  /** Balances after the month, in each debt's currency. */
  debtBalances: { id: string; balance: number }[]
  /** Each debt's required payment this month (debt currency). */
  debtPayments: { id: string; required: number }[]
  /** Extra paid on each debt this month by payoff plans (debt currency). */
  extraPaid: { id: string; amount: number }[]
  events: PlanEvent[]
  bought: MoneyByCurrency
  sold: MoneyByCurrency
}

export interface PlanDebtResult {
  id: string
  title: string
  currency: Currency
  /** Balance today. */
  balance: number
  closesAt: string | null
  /** What is left on it after the deadline month. */
  leftAtDeadline: number
}

export interface PlanBreakdown {
  month: string
  income: number
  regular: number
  living: number
  other: number
  debts: number
  /** «Гроші на витрати до кінця місяця» used (the current month only). */
  inHand: number
  exchange: number
  free: number
  /** Toward the shortfall of earlier months. */
  covered: number
  /** Put aside for a shortfall of later months. */
  reserve: number
  /** The safety margin taken (after the shortfalls). */
  margin: number
  /** Taken by plans with a higher priority that month. */
  higher: number
  /** What was left for this plan. */
  available: number
}

export interface PlanResult {
  id: string
  kind: PlanKind
  status: PlanStatus
  problem: string | null
  /** The target's currency: the plan's own; a cushion of N months and a payoff plan count in the base one. */
  currency: Currency
  /** First month money goes to it (a past start counts from the current month). */
  start: string
  deadline: string
  /** Months from the start to the deadline, both included (0 — the deadline is behind). */
  months: number
  /** Save, cushion: the target; payoff: the debts today, ≈ in the base currency. */
  target: number
  /**
   * Put aside now, in `currency`: «Уже відкладено» + contributions recorded after it (payoff: less the repayments of its
   * debts recorded after it).
   */
  saved: number
  /** The currency «Уже відкладено» is kept in. */
  savedCurrency: Currency
  /**
   * What the «Уже відкладено» field holds now, in `savedCurrency` (the same as `saved`, before converting). null — a rate
   * it needs is missing, so what is left of it is unknown (the stored figure is not it: payments may come off it).
   */
  savedField: number | null
  /** Payoff: repayments of its debts recorded after «Уже відкладено» was stated, taken from it (base). */
  savedSpent: number
  /**
   * The current month against its plan (`currency`), while the plan runs in it: `plan` — its share, counted from the
   * month's start; `done` — already put aside in it (payoff: paid on its debts, required payments included); `rest` —
   * what the rest of the month still gives it (payoff: the required payments still due + extra); `behind` — what is
   * missing after both (0 — on track).
   */
  month: { month: string; plan: number; done: number; rest: number; behind: number } | null
  /** The plan for the next month (native; payoff: the extra, base): «the new monthly» after falling behind. */
  nextMonthly: number | null
  /** Payoff: what of «Уже відкладено» went into the debts in the plan's first month (base). */
  savedUsed: number
  /** Payoff: what of «Уже відкладено» the debts don't need — it goes to no plan (base). */
  savedExcess: number
  /** target − saved. */
  need: number
  /** Per month it needs: save — an even share of what is left; payoff — a constant extra on top of the minimums (base). */
  monthly: number
  /** What it actually gets in its first month (native; payoff: base) — the schedule shows the rest. */
  firstMonth: number
  /** Saved + put aside by the deadline (save, cushion). */
  byDeadline: number
  shortfall: number
  /** The month it is reached with these numbers, if within 20 years; null — not. */
  reachedAt: string | null
  /** The most it can reach by the deadline (every free money left after higher plans), ≤ target. */
  achievable: number
  debts: PlanDebtResult[]
  /** How the first month was counted. */
  breakdown: PlanBreakdown | null
  /** Regular payments that could be cut (not essential), with their monthly share in the base currency. */
  cuts: { id: string; title: string; amount: number; currency: Currency; monthly: number }[]
  cutsTotal: number
  /** Net foreign currency bought up to the deadline: × 2 is what a rate 2 units higher would cost (≈). */
  fx: { currency: Currency; net: number }[]
}

export interface PlanForecast {
  base: Currency
  rates: ResolvedRate[]
  missingRates: Currency[]
  /** Installments with neither a payment nor a number of payments: nothing is counted until one is set. */
  missingTerms: { id: string; title: string }[]
  income: IncomeForecast
  regular: {
    id: string
    title: string
    amount: number
    currency: Currency
    period: 'monthly' | 'yearly'
    essential: boolean
    /** Per month in its own currency (a yearly one ÷ 12). */
    monthly: number
  }[]
  living: { limits: PlanContext['livingLimits']; suggestions: LivingSuggestion[] }
  other: { set: { currency: Currency; amount: number }[]; suggestions: OtherSuggestion[] }
  /** «Гроші на витрати до кінця місяця» that count now (set this month); [] — none or set in an earlier month. */
  inHand: { currency: Currency; amount: number }[]
  /** Of `inHand`, what is left after the contributions recorded since it was set (what the month counts). */
  inHandLeft: { currency: Currency; amount: number }[]
  months: ForecastMonth[]
  plans: PlanResult[]
  /** The first month whose free money is below 0. */
  deficit: { month: string; amount: number } | null
  /** Debts whose balance grows: the required payment doesn't cover the interest. */
  growing: { id: string; title: string }[]
  /**
   * Regular incomes of this month whose day has passed without «Отримано»: not counted as still to come — the person
   * marks them received (and puts what is left into «Уже відкладено») or they didn't come.
   */
  missedIncome: { id: string; title: string; amount: number; currency: Currency }[]
}
