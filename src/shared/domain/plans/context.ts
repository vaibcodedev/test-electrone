/** What main hands to the engine. */

import type { Currency } from '../crm'
import type { DebtTerms } from '../debt-estimates'
import type { BaseRate } from '../exchange-rates'
import type {
  ExpenseCategory,
  MoneyByCurrency,
  RegularSchedule,
  SubscriptionPeriod
} from '../finance'
import type { Plan, PlanContribution } from './plan'
import type { CashBalance, PlanSettings } from './settings'

/* ───────────── What main hands to the engine ───────────── */

/** An open «Я винен» debt with its terms on today's balance. */
export interface PlanDebt extends DebtTerms {
  id: string
  title: string
  currency: Currency
  /** Repay by this day (plain and other loans); null — none. */
  dueAt: number | null
  /** This month's required payment (≈, on the balance the month started from); null — none. */
  required: number | null
  /**
   * Repaid for this month already. A debt entered after this month's payment with «уже сплачено» counts its required
   * payment here (it is inside the entered balance).
   */
  paidThisMonth: number
  /** This month's payment is inside the start balance (`startPaid`): `paidThisMonth` counts it without a record. */
  paidByStart?: boolean
}

export interface PlanContext {
  now: number
  /** The current month (yyyy-mm). */
  month: string
  settings: PlanSettings
  /** Active regular incomes (salary…): added occurrence by occurrence as they are, never inside the median. */
  regularIncomes: (RegularSchedule & {
    id: string
    title: string
    amount: number
    currency: Currency
    active: boolean
  })[]
  /**
   * Full past months (oldest first, up to `HISTORY_MONTHS`, not before the first income ever recorded): income that is
   * not a regular income — contract payments net of the platform fee, and one-off incomes.
   */
  incomeHistory: { month: string; contracts: MoneyByCurrency; oneOff: MoneyByCurrency }[]
  /** Average withdrawal fee per currency over 12 months (fee ÷ amount): contract money reaches the card without it. */
  withdrawalFees: { currency: Currency; share: number }[]
  /** The latest withdrawal of a currency into the base one: the selling rate's default. */
  lastRates: { currency: Currency; rate: number; at: number }[]
  /**
   * The latest bank rates in the base currency (selling and buying), taken by Vault itself: after the person's own, before
   * the latest withdrawal. Optional: none while «Підтягувати курси автоматично» is off, nor in an older build's context.
   */
  autoRates?: BaseRate[]
  /** Active regular payments I pay myself (a client-paid one never counts). */
  regularPayments: {
    id: string
    title: string
    amount: number
    currency: Currency
    period: SubscriptionPeriod
    essential: boolean
    startedAt: number | null
    /** Its day (and a yearly one's month): a monthly one started after its day is first paid the month after. */
    billingDay: number
    billingMonth: number
  }[]
  livingLimits: { id: string; category: ExpenseCategory; currency: Currency; amount: number }[]
  /** Spent against each limit in the last full months (oldest first, up to 3, not before the first expense). */
  livingHistory: {
    month: string
    spent: { category: ExpenseCategory; currency: Currency; amount: number }[]
  }[]
  /**
   * The last full months (oldest first, up to 6, not before the first expense): spending no regular payment, living
   * limit or debt covers — one-off expenses outside the limited categories and connects bought.
   */
  otherHistory: {
    month: string
    spent: { category: ExpenseCategory; currency: Currency; amount: number }[]
  }[]
  debts: PlanDebt[]
  /** «Мені винні»: never counted as income, shown as a possible extra. */
  owed: { id: string; title: string; balance: number; currency: Currency; dueAt: number | null }[]
  balances: CashBalance[]
  /**
   * The current month so far: only what is still ahead of it counts (money already received and not spent is
   * «Гроші на витрати до кінця місяця» for what the month still needs, or a plan's «Уже відкладено»). Regular incomes
   * marked «Отримано», regular payments marked paid, and what was spent against each living limit.
   */
  current: {
    /** Occurrences of this month marked «Отримано»: the regular income and the occurrence's key. */
    receivedRegular: { id: string; key: string }[]
    /** Regular payments marked paid for this month (by the month of the mark, not of the expense's date). */
    paidRegular: string[]
    livingSpent: { category: ExpenseCategory; currency: Currency; amount: number }[]
  }
  /** Every live plan, by priority. */
  plans: Plan[]
  /** «Відкласти» of every live plan (oldest first). Optional: a context from an older build has none. */
  contributions?: PlanContribution[]
  /**
   * Repayments of «Я винен» debts (open, closed or in the trash: money paid is gone either way) recorded since the
   * earliest payoff plan — they are taken from its «Уже відкладено» and shown as its history.
   */
  repayments?: PlanRepayment[]
}

/** One repayment of a «Я винен» debt, as payoff plans read it. */
export interface PlanRepayment {
  id: string
  debtId: string
  debtTitle: string
  /** The debt's currency (the amount is in it). */
  currency: Currency
  at: number
  amount: number
  /** Interest and commission inside it. */
  charge: number | null
  /** What it cost in another currency (UAH spent on a USD payment). */
  spent: number | null
  spentCurrency: Currency | null
  /** yyyy-mm the payment counts for. */
  forMonth: string | null
  createdAt: number
  /** The debt is in the trash. */
  trashed: boolean
}
