import { and, asc, eq, gte, isNotNull, isNull, lte, min } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import {
  livingRows,
  type ExpenseCategory,
  type LivingLimit,
  type MoneyByCurrency,
  type RegularPeriod
} from '@shared/domain/finance'
import {
  addMonths,
  HISTORY_MONTHS,
  latestDeadline,
  TOO_FAR,
  monthOf,
  planProblem,
  type CashBalance,
  type PlanContext
} from '@shared/domain/plans'
import { ratesIn } from '@shared/domain/exchange-rates'
import {
  cashBalances,
  expenses,
  incomes,
  regularIncomes,
  subscriptions,
  withdrawals
} from '../../../db/schema'
import { now, UserError } from '../../../core/util'
import { add, monthRange } from '../money'
import { PlansSettings } from './settings'

/** What the engine gets: the plans' context from the rest of Фінанси. */
export abstract class PlansContext extends PlansSettings {
  context(): PlanContext {
    // Midnight: the same answer all day, so an unchanged context keeps its identity in the renderer's cache.
    const at = new Date(new Date(now()).setHours(0, 0, 0, 0)).getTime()
    const month = monthOf(at)
    const settings = this.settings()
    const base = settings.baseCurrency

    // Income: the median looks only at full months since the first income ever written down.
    const firstIncome = this.firstMonthOf([
      this.sources.contractIncome(0, at).at(-1)?.paidAt,
      this.db
        .select({ v: min(incomes.at) })
        .from(incomes)
        .get()?.v
    ])
    const incomeHistory = this.fullMonths(HISTORY_MONTHS, firstIncome, month).map((m) => {
      const [from, to] = monthRange(m)
      const contracts: MoneyByCurrency = {}
      for (const i of this.sources.contractIncome(from, to)) add(contracts, i.currency, i.net)
      const oneOff: MoneyByCurrency = {}
      // A regular income marked «Отримано» is counted as a regular one: never a second time in the median.
      for (const i of this.db
        .select()
        .from(incomes)
        .where(and(gte(incomes.at, from), lte(incomes.at, to), isNull(incomes.regularId)))
        .all())
        add(oneOff, i.currency as Currency, i.amount)
      return { month: m, contracts, oneOff }
    })

    // Withdrawals: the average fee of a year, and the latest rate into the base currency.
    const yearAgo = monthRange(addMonths(month, -12))[0]
    const wd = this.db.select().from(withdrawals).where(gte(withdrawals.at, yearAgo)).all()
    const fee = new Map<Currency, { fee: number; amount: number }>()
    for (const w of wd) {
      const c = w.currency as Currency
      const cur = fee.get(c) ?? { fee: 0, amount: 0 }
      fee.set(c, { fee: cur.fee + w.fee, amount: cur.amount + w.amount })
    }
    const lastRates = new Map<Currency, { rate: number; at: number }>()
    for (const w of this.db
      .select()
      .from(withdrawals)
      .where(eq(withdrawals.receivedCurrency, base))
      .all()) {
      const c = w.currency as Currency
      // A rate of exactly 1 between two currencies is a placeholder of old withdrawals, never a real rate.
      if (c === base || !(w.rate > 0) || w.rate === 1) continue
      const prev = lastRates.get(c)
      if (!prev || w.at > prev.at) lastRates.set(c, { rate: w.rate, at: w.at })
    }

    // Spending: full months since the first expense.
    const firstExpense = this.firstMonthOf([
      this.db
        .select({ v: min(expenses.at) })
        .from(expenses)
        .get()?.v
    ])
    const limits = this.sources.livingLimits()
    const limited = new Set(limits.map((l) => `${l.category}:${l.currency}`))
    const livingHistory = this.fullMonths(3, firstExpense, month).map((m) => {
      const [from, to] = monthRange(m)
      return {
        month: m,
        spent: livingRows(limits, this.sources.expensesIn(from, to)).map((r) => ({
          category: r.category as ExpenseCategory,
          currency: r.currency,
          amount: r.spent
        }))
      }
    })
    const otherHistory = this.fullMonths(HISTORY_MONTHS, firstExpense, month).map((m) => {
      const [from, to] = monthRange(m)
      const sums = new Map<
        string,
        { category: ExpenseCategory; currency: Currency; amount: number }
      >()
      const put = (category: ExpenseCategory, currency: Currency, amount: number): void => {
        const k = `${category}:${currency}`
        const cur = sums.get(k) ?? { category, currency, amount: 0 }
        cur.amount = Math.round((cur.amount + amount) * 100) / 100
        sums.set(k, cur)
      }
      // Not what a regular payment created, not debt interest (it is inside the debt payments), not a limited
      // category (the limit already covers it): nothing is subtracted twice.
      for (const e of this.sources.expensesIn(from, to))
        if (!e.subscriptionId && !e.debtId && !limited.has(`${e.category}:${e.currency}`))
          put(e.category, e.currency, e.amount)
      for (const c of this.sources.creditPurchases(from, to)) put('connects', c.currency, c.cost)
      return { month: m, spent: [...sums.values()] }
    })

    const debts = this.sources.debts()
    const plans = this.all()
    // Repayments matter to payoff plans from when their «Уже відкладено» was stated (and as their history).
    const payoff = plans.filter((p) => p.kind === 'payoff')
    // …and to the money in hand from when it was stated (what was paid beyond the required since comes off it).
    const handSince =
      settings.inHandMonth === month && settings.inHand.length
        ? (settings.inHandAt ?? monthRange(month)[0])
        : null
    const starts = [
      ...payoff.map((p) => Math.min(p.createdAt, p.savedAt ?? p.createdAt)),
      ...(handSince === null ? [] : [handSince])
    ]
    const since = starts.length ? Math.min(...starts) : null
    return {
      now: at,
      month,
      settings,
      regularIncomes: this.db
        .select()
        .from(regularIncomes)
        .where(eq(regularIncomes.active, true))
        .all()
        .map((r) => ({
          id: r.id,
          title: r.title,
          amount: r.amount,
          currency: r.currency as Currency,
          period: r.period as RegularPeriod,
          day: r.day,
          weekday: r.weekday,
          everyWeeks: r.everyWeeks,
          weekdaysOnly: r.weekdaysOnly,
          active: r.active,
          startedAt: r.startedAt,
          createdAt: r.createdAt
        })),
      incomeHistory,
      withdrawalFees: [...fee]
        .filter(([, v]) => v.amount > 0)
        .map(([currency, v]) => ({ currency, share: Math.min(1, v.fee / v.amount) })),
      lastRates: [...lastRates].map(([currency, v]) => ({ currency, ...v })),
      autoRates: ratesIn(base, this.sources.autoRates()),
      regularPayments: this.db
        .select()
        .from(subscriptions)
        .where(and(eq(subscriptions.active, true), eq(subscriptions.ownExpense, true)))
        .all()
        .map((s) => ({
          id: s.id,
          title: s.title,
          amount: s.amount,
          currency: s.currency as Currency,
          period: s.period as 'monthly' | 'yearly',
          essential: s.essential,
          startedAt: s.startedAt,
          billingDay: s.billingDay,
          billingMonth: s.billingMonth
        })),
      livingLimits: limits.map((l) => ({
        id: l.id,
        category: l.category,
        currency: l.currency,
        amount: l.amount
      })),
      livingHistory,
      otherHistory,
      debts: debts.owe,
      owed: debts.owed,
      balances: this.balances(),
      current: this.currentMonth(month, limits),
      plans,
      contributions: this.contributionsOf(plans.map((p) => p.id)),
      repayments: since === null ? [] : this.sources.repayments(since)
    }
  }

  /** What already happened in the current month: received regular incomes, paid regular payments, living spent. */
  private currentMonth(month: string, limits: LivingLimit[]): PlanContext['current'] {
    const [from, to] = monthRange(month)
    const spent = this.sources.expensesIn(from, to)
    return {
      receivedRegular: this.db
        .select({ id: incomes.regularId, key: incomes.regularKey, month: incomes.regularMonth })
        .from(incomes)
        .where(eq(incomes.regularMonth, month))
        .all()
        .flatMap((r) => (r.id ? [{ id: r.id, key: r.key ?? r.month ?? month }] : [])),
      // By the month the mark was made for: a payment whose date moved to another month is still this month's.
      paidRegular: [
        ...new Set(
          this.db
            .select({ id: expenses.subscriptionId })
            .from(expenses)
            .where(and(isNotNull(expenses.subscriptionId), eq(expenses.regularMonth, month)))
            .all()
            .flatMap((r) => (r.id ? [r.id] : []))
        )
      ],
      livingSpent: livingRows(limits, spent).map((r) => ({
        category: r.category as ExpenseCategory,
        currency: r.currency,
        amount: r.spent
      }))
    }
  }

  /* ───────── balances ───────── */

  balances(): CashBalance[] {
    return this.db
      .select()
      .from(cashBalances)
      .orderBy(asc(cashBalances.createdAt))
      .all()
      .map((r) => ({ ...r, currency: r.currency as Currency }))
  }

  /* ───────── writes ───────── */

  protected check(p: Parameters<typeof planProblem>[0]): void {
    const problem = planProblem(p)
    if (problem) throw new UserError(problem)
    if (p.deadline > latestDeadline(monthOf(now()))) throw new UserError(TOO_FAR)
  }
}
