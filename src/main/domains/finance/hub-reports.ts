import { and, asc, eq, gte, isNotNull, lte } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import type {
  ExpenseCategory,
  FinanceOverview,
  MoneyByCurrency,
  MonthInBase,
  MonthReport,
  RateBook,
  SubscriptionMonthRow
} from '@shared/domain/finance'
import { billingDayIn } from '@shared/domain/finance'
import { fmtMoney } from '@shared/money'
import { expenses, platforms, subscriptions, withdrawals } from '../../db/schema'
import { endOfDay, now, startOfMonth } from '../../core/util'
import { add, minus, monthKey, monthRange, plus, r2 } from './money'
import { FinanceStore } from './hub-store'
import { flowsInBase } from './in-base'

/** The month report, the overview, the calendar feed and reminders. */
export abstract class FinanceReports extends FinanceStore {
  /**
   * Calendar feed: subscription payments of every month overlapping [from, to], debt payment days and due dates, plan
   * contributions and each plan's money of a month.
   */
  calendarFeed(from: number, to: number): CalendarItem[] {
    return [
      ...this.subscriptionFeed(from, to),
      ...this.debts.calendarFeed(from, to),
      ...this.plans.calendarFeed(from, to)
    ]
  }

  private subscriptionFeed(from: number, to: number): CalendarItem[] {
    const items: CalendarItem[] = []
    for (let m = startOfMonth(from); m <= to; m = monthRange(monthKey(m))[1] + 1) {
      const month = monthKey(m)
      for (const s of this.subscriptionMonth(month)) {
        if (s.dueAt < from || s.dueAt > to) continue
        items.push({
          key: `subscription:${s.id}:${month}`,
          source: 'subscription',
          ref: { type: 'event', id: s.id },
          route: `/finance/expenses?month=${month}`,
          title: `Платіж: ${s.title} · ${fmtMoney(s.amount, s.currency)}`,
          startAt: s.dueAt,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.subscription,
          done: !!s.expenseId
        })
      }
    }
    return items
  }

  /**
   * The regular payments of a month, each with its «оплачено» state. Paid is the month the mark was made for
   * (`regularMonth`), not the expense's date: moving the date to another month leaves the mark where it was.
   */
  subscriptionMonth(month: string): SubscriptionMonthRow[] {
    const links = this.credentialLinks()
    const subs = this.db
      .select()
      .from(subscriptions)
      .orderBy(asc(subscriptions.billingDay))
      .all()
      .map((r) => this.toSub(r, links))
    const paid = this.db
      .select()
      .from(expenses)
      .where(and(isNotNull(expenses.subscriptionId), eq(expenses.regularMonth, month)))
      .orderBy(asc(expenses.createdAt))
      .all()
    // A month's billing day (billingDayIn): none before the start — a payment started after its day this month is
    // first due next month, here, in the calendar and in finance plans alike. One marked paid for the month stays.
    return subs.flatMap((s) => {
      const e = paid.find((x) => x.subscriptionId === s.id)
      if (!s.active && !e) return []
      const dueAt =
        billingDayIn(s, month) ?? (e ? billingDayIn({ ...s, startedAt: null }, month) : null)
      return dueAt === null
        ? []
        : [
            {
              ...s,
              dueAt,
              expenseId: e?.id ?? null,
              paidAmount: e?.amount ?? null,
              paidCurrency: e ? (e.currency as Currency) : null
            }
          ]
    })
  }

  /* ───────── month report ───────── */

  /** Money of [from, to] in the base currency, each amount at the rate of its day (in-base.ts). */
  inBase(from: number, to: number, book: RateBook = this.book()): MonthInBase {
    return flowsInBase(
      {
        income: (a, b, k) => this.income(a, b, k),
        otherIncome: (a, b, k) => this.otherIncome.incomesIn(a, b, k),
        expensesIn: (a, b, k) => this.expensesIn(a, b, k),
        creditPurchases: (a, b) => this.freelance.creditPurchases(a, b),
        withdrawals: (a, b) =>
          this.db
            .select()
            .from(withdrawals)
            .where(and(gte(withdrawals.at, a), lte(withdrawals.at, b)))
            .all()
      },
      from,
      to,
      book
    )
  }

  month(month: string, book: RateBook = this.book()): MonthReport {
    const [from, to] = monthRange(month)
    const income = this.income(from, to)
    const gross: MoneyByCurrency = {}
    const fees: MoneyByCurrency = {}
    const net: MoneyByCurrency = {}
    for (const i of income) {
      add(gross, i.currency, i.gross)
      add(fees, i.currency, i.fee)
      add(net, i.currency, i.net)
    }
    const exp = this.expensesIn(from, to)
    const expensesSum: MoneyByCurrency = {}
    const byCat = new Map<
      string,
      { category: ExpenseCategory; amount: number; currency: Currency }
    >()
    for (const e of exp) {
      add(expensesSum, e.currency, e.amount)
      const k = `${e.category}:${e.currency}`
      const cur = byCat.get(k) ?? { category: e.category, amount: 0, currency: e.currency }
      cur.amount = r2(cur.amount + e.amount)
      byCat.set(k, cur)
    }
    const creditPurchases: MoneyByCurrency = {}
    for (const c of this.freelance.creditPurchases(from, to)) {
      add(creditPurchases, c.currency, c.cost)
      const k = `connects:${c.currency}`
      const cur = byCat.get(k) ?? {
        category: 'connects' as ExpenseCategory,
        amount: 0,
        currency: c.currency
      }
      cur.amount = r2(cur.amount + c.cost)
      byCat.set(k, cur)
    }
    const wd = this.db
      .select()
      .from(withdrawals)
      .where(and(gte(withdrawals.at, from), lte(withdrawals.at, to)))
      .all()
    const withdrawn: MoneyByCurrency = {}
    const received: MoneyByCurrency = {}
    const withdrawalFees: MoneyByCurrency = {}
    for (const w of wd) {
      add(withdrawn, w.currency as Currency, w.amount)
      add(withdrawalFees, w.currency as Currency, w.fee)
      add(received, w.receivedCurrency as Currency, w.received)
    }
    const otherIncome: MoneyByCurrency = {}
    for (const i of this.otherIncome.incomesIn(from, to)) add(otherIncome, i.currency, i.amount)
    const allIncome = plus(net, otherIncome)
    // «Не позначено» is only what has come: a payment or income whose day is still ahead is no reminder, and a
    // payment the client pays is not mine to mark. What is already marked counts whatever its day.
    const endToday = endOfDay(now())
    const subs = this.subscriptionMonth(month).filter(
      (s) => s.expenseId || (s.ownExpense && s.dueAt <= endToday)
    )
    const regular = this.otherIncome
      .regularMonth(month)
      .filter((r) => r.incomeId || r.dueAt <= endToday)
    return {
      month,
      from,
      to,
      gross,
      fees,
      net,
      otherIncome,
      incomeTotal: allIncome,
      expenses: expensesSum,
      creditPurchases,
      withdrawn,
      received,
      withdrawalFees,
      profit: minus(allIncome, expensesSum, creditPurchases, withdrawalFees),
      expensesByCategory: [...byCat.values()].sort((a, b) => b.amount - a.amount),
      income,
      subscriptionsDue: subs.length,
      subscriptionsPaid: subs.filter((s) => s.expenseId).length,
      regularIncomeDue: regular.length,
      regularIncomeReceived: regular.filter((r) => r.incomeId).length,
      inBase: this.inBase(from, to, book)
    }
  }

  /**
   * `month` (yyyy-mm) is the month picked on the page: inside the last 12 months the chart window stays
   * the same, an older (or future) month moves it to the 12 months that end with it.
   */
  overview(month?: string): FinanceOverview {
    const months: FinanceOverview['months'] = []
    const keysEndingAt = (d: Date): string[] =>
      Array.from({ length: 12 }, (_, i) =>
        monthKey(new Date(d.getFullYear(), d.getMonth() - 11 + i, 1).getTime())
      )
    let keys = keysEndingAt(new Date())
    if (month && !keys.includes(month)) {
      const [y, m] = month.split('-').map(Number)
      keys = keysEndingAt(new Date(y, m - 1, 1))
    }
    const book = this.book()
    for (const key of keys) {
      const r = this.month(key, book)
      months.push({
        month: key,
        net: r.net,
        income: r.incomeTotal,
        expenses: minus(r.expenses, {}),
        profit: r.profit,
        inBase: { income: r.inBase.income, spent: r.inBase.spent, profit: r.inBase.profit }
      })
      // «Витрати» are one rule everywhere (the month tile, this chart, «Підсумки тижня»): expenses, bid credits bought
      // and withdrawal fees — so income − expenses is the profit.
      for (const extra of [r.creditPurchases, r.withdrawalFees])
        for (const [c, v] of Object.entries(extra))
          add(months[months.length - 1].expenses, c as Currency, v ?? 0)
    }
    const allIncome = this.income(0, now())
    const plats = this.db.select().from(platforms).where(eq(platforms.archived, false)).all()
    const platformBalances = plats
      .filter((p) => p.kind !== 'direct')
      .map((p) => {
        const earned = allIncome
          .filter((i) => i.platformId === p.id && i.currency === p.currency)
          .reduce((s, i) => s + i.net, 0)
        const out = this.db
          .select()
          .from(withdrawals)
          .where(eq(withdrawals.platformId, p.id))
          .all()
          .filter((w) => w.currency === p.currency)
          .reduce((s, w) => s + w.amount, 0)
        return {
          platformId: p.id,
          name: p.name,
          currency: p.currency as Currency,
          balance: r2(earned - out)
        }
      })
    const monthlySubscriptions: MoneyByCurrency = {}
    for (const s of this.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.active, true), eq(subscriptions.ownExpense, true)))
      .all()) {
      add(
        monthlySubscriptions,
        s.currency as Currency,
        s.period === 'yearly' ? s.amount / 12 : s.amount
      )
    }
    return { months, platformBalances, monthlySubscriptions }
  }

  /**
   * The morning finance reminder: open debts whose payment or due date is today, and (in the last days of a month) plans
   * whose share of the month isn't put aside yet. Counts only.
   */
  remindersDue(at: number): { debts: number; plans: number } {
    return { debts: this.debts.dueToday(at), plans: this.plans.behindNow(at) }
  }
}
