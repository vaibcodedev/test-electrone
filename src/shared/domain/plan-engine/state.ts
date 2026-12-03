/** The engine's working state between its steps. */

import type { Currency } from '../crm'
import type { Plan, PlanContext, PlanKind } from '../plans'
import type { DebtMonth, DebtState } from './debt-model'
import type { IncomeForecast } from './income'
import type { Pools } from './pools'
import type { ForecastMonth, PlanForecast } from './results'

/* ───────────── Simulation ───────────── */

export interface Prepared {
  ctx: PlanContext
  base: Currency
  sell: (c: Currency) => number
  buy: (c: Currency) => number
  income: IncomeForecast
  monthlyRegular: PlanForecast['regular']
  /** Regular income of a month, occurrence by occurrence (see `regularIncomeByMonth`). */
  regularIncome: (month: string) => readonly { currency: Currency; amount: number }[]
  day: number
  /** Share of the current month still ahead (today included): 1 on the 1st, ≈ 0,03 on the 31st. */
  rest: number
  /** «Гроші на витрати до кінця місяця» that count this month. */
  inHand: { currency: Currency; amount: number }[]
}

export interface PlanState {
  plan: Plan
  kind: PlanKind
  currency: Currency
  start: string
  startIdx: number
  deadlineIdx: number
  target: number | null
  got: number
  reachedIdx: number | null
  debtIds: string[]
  /** Payoff: the constant extra (base) the plan sends on top of the minimums; Infinity — everything available. */
  extra: number | null
  /** Payoff: what it planned to send this month (min of `extra` and what was available). */
  planned: number
  /** Payoff: what of «Уже відкладено» went into the debts (base). */
  savedUsed: number
  firstAsk: number | null
  /** What the plan got in its first month. */
  firstGot: number | null
  avail: number[]
  allocNative: number[]
  allocBase: number[]
  /** Put aside already (see `SavedMoney`). */
  saved: SavedMoney
  /** Each month's plan: save — its share counted from the month's start (native); payoff — the extra (base). */
  asks: number[]
  /** Payoff, current month: what was already paid on its debts beyond their required payments (base). */
  spentNow: number
}

/** What is put aside for a plan now. */
export interface SavedMoney {
  /** In the target's currency (payoff: base): «Уже відкладено» + later contributions (payoff: − later repayments). */
  now: number
  /** Of `now`, put aside in the current month (target's currency). */
  thisMonth: number
  /** Payoff: repayments of its debts recorded after «Уже відкладено», taken from it (base). */
  spent: number
  /** Payoff: of `spent`, what repayments dated in the current month took (the pot paid them, not the month's money). */
  spentThisMonth: number
  /** The field «Уже відкладено» now, in its own currency. */
  field: number
}

export interface RunResult {
  months: ForecastMonth[]
  states: PlanState[]
  debts: Map<string, DebtState>
  balancesAt: Map<number, Map<string, number>>
}

/** One month of `run`, as its plan steps see it. */
export interface MonthRun {
  prep: Prepared
  idx: number
  month: string
  current: boolean
  ahead: Map<string, number[]> | null
  pools: Pools
  debts: Map<string, DebtState>
  dm: Map<string, DebtMonth>
  pay: Map<string, number>
  extraPaid: Map<string, number>
  claimed: Set<string>
  planRows: ForecastMonth['plans']
  /** A whole month of mandatory spending. */
  fullMonth: number
  toBase: (c: Currency, v: number) => number
  toBaseBuy: (c: Currency, v: number) => number
}
