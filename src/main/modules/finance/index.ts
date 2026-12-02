/**
 * Finance hub backend. Contract income is derived from paid contract payments minus the contract/platform fee
 * (never entered twice); other income lives in its own part (`other-income.ts`). Regular payments (`subscriptions`)
 * are recurring templates; marking one paid for a month creates an expense. «На життя» limits — `living.ts`.
 */
import { and, asc, desc, eq, gte, isNotNull, isNull, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { FinanceApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import {
  expenseInputSchema,
  financeOverviewQuerySchema,
  expensePatchSchema,
  monthQuerySchema,
  subscriptionInputSchema,
  subscriptionPatchSchema,
  withdrawalInputSchema,
  withdrawalPatchSchema,
  type Expense,
  type ExpenseCategory,
  type ExpenseInputCategory,
  type FinanceOverview,
  type IncomeRow,
  type MoneyByCurrency,
  type MonthReport,
  type Subscription,
  type SubscriptionCredential,
  type SubscriptionMonthRow,
  type SubscriptionPeriod,
  type Withdrawal
} from '@shared/domain/finance'
import {
  clients,
  credentials,
  expenses,
  payments,
  platforms,
  projects,
  subscriptions,
  withdrawals
} from '../../db/schema'
import type { Orm } from '../../db/client'
import { newId, now, NotFoundError, startOfMonth } from '../../core/util'
import { idArg, updateArgs, type ModuleContext } from '../context'
import { add, minus, monthKey, monthRange, plus, r2 } from './money'
import { OtherIncome } from './other-income'
import { Living } from './living'
import { Debts } from './debts'
import { Plans } from './plans'

export { monthKey, monthRange } from './money'

/** What Фінанси reads from Фріланс (the composition root hands the freelance module): bid credits bought. */
export interface CreditPurchases {
  creditPurchases(from: number, to: number): { currency: Currency; cost: number }[]
}

export class FinanceModule {
  /** Income besides contracts: one-off and regular. */
  readonly otherIncome: OtherIncome
  /** «На життя» limits. */
  readonly living: Living
  /** Борги: a registry entity of its own (`debts` namespace); its interest joins the month's expenses. */
  readonly debts: Debts
  /** Фінплани: a registry entity of its own (`plans` namespace); reads the rest of Фінанси through `PlanSources`. */
  readonly plans: Plans

  constructor(
    private readonly m: ModuleContext,
    private readonly freelance: CreditPurchases
  ) {
    this.otherIncome = new OtherIncome(m)
    // The plans keep money already paid from «Уже відкладено» taken when a debt's history changes for good.
    this.debts = new Debts(m, {
      beforePurge: (id) => this.plans.beforeDebtPurge(id),
      entryEdited: (before, after) => this.plans.repaymentEdited(before, after)
    })
    this.living = new Living(m, (from, to) => this.expensesIn(from, to))
    this.plans = new Plans(m, {
      contractIncome: (from, to) => this.income(from, to),
      expensesIn: (from, to) => this.expensesIn(from, to),
      creditPurchases: (from, to) => this.freelance.creditPurchases(from, to),
      livingLimits: () => this.living.limits(),
      debts: () => this.debts.forPlans(),
      repayments: (since) => this.debts.repaymentsSince(since)
    })
  }

  private get db(): Orm {
    return this.m.db.orm
  }

  /* ───────── income ───────── */

  income(from: number, to: number): IncomeRow[] {
    return this.db
      .select({
        pay: payments,
        projectTitle: projects.title,
        feePercent: projects.feePercent,
        platformId: projects.platformId,
        platformName: platforms.name,
        platformFee: platforms.defaultFeePercent,
        clientName: clients.name
      })
      .from(payments)
      .innerJoin(projects, eq(projects.id, payments.projectId))
      .leftJoin(platforms, eq(platforms.id, projects.platformId))
      .leftJoin(clients, eq(clients.id, projects.clientId))
      .where(
        and(
          isNull(projects.deletedAt),
          eq(payments.status, 'paid'),
          gte(payments.paidAt, from),
          lte(payments.paidAt, to)
        )
      )
      .orderBy(desc(payments.paidAt))
      .all()
      .map((r) => {
        const feePercent = r.feePercent ?? r.platformFee ?? 0
        const fee = r2((r.pay.amount * feePercent) / 100)
        return {
          paymentId: r.pay.id,
          projectId: r.pay.projectId,
          projectTitle: r.projectTitle,
          clientName: r.clientName,
          platformId: r.platformId,
          platformName: r.platformName,
          gross: r.pay.amount,
          feePercent,
          fee,
          net: r2(r.pay.amount - fee),
          currency: r.pay.currency as Currency,
          paidAt: r.pay.paidAt!
        }
      })
  }

  /* ───────── subscriptions ───────── */

  private toSub(
    r: typeof subscriptions.$inferSelect,
    links: Map<string, SubscriptionCredential> = this.credentialLinks()
  ): Subscription {
    return {
      ...r,
      currency: r.currency as Currency,
      period: r.period as SubscriptionPeriod,
      category: r.category as ExpenseInputCategory,
      credential: links.get(r.id) ?? null
    }
  }

  /** Accesses that a subscription pays for (credentials.subscriptionId), by subscription id: the back link. */
  private credentialLinks(): Map<string, SubscriptionCredential> {
    const out = new Map<string, SubscriptionCredential>()
    for (const c of this.db
      .select({
        id: credentials.id,
        label: credentials.label,
        projectId: credentials.projectId,
        clientId: credentials.clientId,
        subscriptionId: credentials.subscriptionId
      })
      .from(credentials)
      .where(isNotNull(credentials.subscriptionId))
      .orderBy(asc(credentials.label))
      .all()) {
      if (out.has(c.subscriptionId!)) continue
      out.set(c.subscriptionId!, {
        id: c.id,
        label: c.label,
        owner: c.projectId
          ? { type: 'project', id: c.projectId }
          : c.clientId
            ? { type: 'client', id: c.clientId }
            : null
      })
    }
    return out
  }

  /** Subscriptions a client pays (`ownExpense = false`): their «оплачено» marks are no expenses of mine. */
  private clientPaid(): Set<string> {
    return new Set(
      this.db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(eq(subscriptions.ownExpense, false))
        .all()
        .map((r) => r.id)
    )
  }

  /**
   * My expenses in [from, to]: everything but the paid marks of client-paid subscriptions, plus interest and fees of
   * my debts (derived from their history, read-only here). Every sum of expenses (month report, chart, weekly review,
   * the «Витрати» list) reads this, so such a subscription is never counted and a debt's interest is counted once.
   */
  expensesIn(from: number, to: number): Expense[] {
    const notMine = this.clientPaid()
    const own = this.db
      .select()
      .from(expenses)
      .where(and(gte(expenses.at, from), lte(expenses.at, to)))
      .all()
      .filter((e) => !e.subscriptionId || !notMine.has(e.subscriptionId))
      .map((e) => this.toExpense(e))
    return [...own, ...this.debts.chargesIn(from, to)].sort((a, b) => b.at - a.at)
  }

  private toExpense(r: typeof expenses.$inferSelect): Expense {
    return {
      ...r,
      currency: r.currency as Currency,
      category: r.category as ExpenseCategory,
      debtId: null
    }
  }

  private toWithdrawal(r: typeof withdrawals.$inferSelect): Withdrawal {
    return {
      ...r,
      currency: r.currency as Currency,
      receivedCurrency: r.receivedCurrency as Currency
    }
  }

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
          title: `Платіж: ${s.title} · ${s.amount} ${s.currency}`,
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

  subscriptionMonth(month: string): SubscriptionMonthRow[] {
    const [from, to] = monthRange(month)
    const [y, mm] = month.split('-').map(Number)
    const daysInMonth = new Date(y, mm, 0).getDate()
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
      .where(and(gte(expenses.at, from), lte(expenses.at, to)))
      .all()
      .filter((e) => e.subscriptionId)
    return subs
      .filter(
        (s) =>
          (s.active || paid.some((e) => e.subscriptionId === s.id)) &&
          (!s.startedAt || s.startedAt <= to)
      )
      .filter((s) => s.period === 'monthly' || s.billingMonth === mm - 1)
      .map((s) => {
        const e = paid.find((x) => x.subscriptionId === s.id)
        return {
          ...s,
          dueAt: new Date(y, mm - 1, Math.min(s.billingDay, daysInMonth), 12).getTime(),
          expenseId: e?.id ?? null,
          paidAmount: e?.amount ?? null
        }
      })
  }

  /* ───────── month report ───────── */

  month(month: string): MonthReport {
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
    const subs = this.subscriptionMonth(month)
    const otherIncome = this.otherIncome.totalIn(from, to)
    const allIncome = plus(net, otherIncome)
    const regular = this.otherIncome.regularMonth(month)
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
      regularIncomeReceived: regular.filter((r) => r.incomeId).length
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
    for (const key of keys) {
      const r = this.month(key)
      months.push({
        month: key,
        net: r.net,
        income: r.incomeTotal,
        expenses: minus(r.expenses, {}),
        profit: r.profit
      })
      for (const [c, v] of Object.entries(r.creditPurchases))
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

  /* ───────── API ───────── */

  api(): FinanceApi {
    const range = z.object({ from: z.number(), to: z.number() })
    return {
      overview: async (args) => this.overview(financeOverviewQuerySchema.parse(args)?.month),
      month: async (args) => this.month(monthQuerySchema.parse(args).month),
      income: async (args) => {
        const { from, to } = range.parse(args)
        return this.income(from, to)
      },
      subscriptions: async () => {
        const links = this.credentialLinks()
        return this.db
          .select()
          .from(subscriptions)
          .orderBy(desc(subscriptions.active), asc(subscriptions.billingDay))
          .all()
          .map((r) => this.toSub(r, links))
      },
      subscriptionMonth: async (args) => this.subscriptionMonth(monthQuerySchema.parse(args).month),
      createSubscription: async (input) => {
        const data = subscriptionInputSchema.parse(input)
        const ts = now()
        return this.toSub(
          this.db
            .insert(subscriptions)
            .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
            .returning()
            .get()
        )
      },
      updateSubscription: async (args) => {
        const { id, patch } = updateArgs(subscriptionPatchSchema).parse(args)
        const row = this.db
          .update(subscriptions)
          .set({ ...patch, updatedAt: now() })
          .where(eq(subscriptions.id, id))
          .returning()
          .get()
        if (!row) throw new NotFoundError('Регулярний платіж', id)
        return this.toSub(row)
      },
      removeSubscription: async (id) => {
        const subId = idArg.parse(id)
        const row = this.db.select().from(subscriptions).where(eq(subscriptions.id, subId)).get()
        if (!row) return
        this.m.db.tx(() => {
          // Past expenses stay (history); only the template goes. A client-paid one never had expenses of mine:
          // its «оплачено» marks go with it, or they would turn into my expenses once the template is gone.
          if (!row.ownExpense)
            this.db.delete(expenses).where(eq(expenses.subscriptionId, subId)).run()
          // An access it paid for keeps living without the payment line.
          this.db
            .update(credentials)
            .set({ subscriptionId: null })
            .where(eq(credentials.subscriptionId, subId))
            .run()
          this.db.delete(subscriptions).where(eq(subscriptions.id, subId)).run()
        })
      },
      setSubscriptionPaid: async (args) => {
        const { id, month, paid, amount } = z
          .object({
            id: idArg,
            month: z.string().regex(/^\d{4}-\d{2}$/),
            paid: z.boolean(),
            // Becomes an expense: same ceiling as expenseInputSchema.amount.
            amount: expenseInputSchema.shape.amount.optional()
          })
          .parse(args)
        const row = this.subscriptionMonth(month).find((s) => s.id === id)
        const raw = row
          ? undefined
          : this.db.select().from(subscriptions).where(eq(subscriptions.id, id)).get()
        if (!row && !raw) throw new NotFoundError('Регулярний платіж', id)
        const sub = row ?? this.toSub(raw!)
        const [from, to] = monthRange(month)
        const ofMonth = and(
          eq(expenses.subscriptionId, id),
          gte(expenses.at, from),
          lte(expenses.at, to)
        )
        const existing = this.db.select().from(expenses).where(ofMonth).get()
        if (paid && existing) {
          // Already paid: only the amount changes — the title, note and category the person edited stay.
          if (amount !== undefined && amount !== existing.amount)
            this.db.update(expenses).set({ amount }).where(eq(expenses.id, existing.id)).run()
          return
        }
        this.db.delete(expenses).where(ofMonth).run()
        if (paid) {
          this.db
            .insert(expenses)
            .values({
              id: newId(),
              title: sub.title,
              amount: amount ?? sub.amount,
              currency: sub.currency,
              category: sub.category,
              at: row?.dueAt ?? from,
              subscriptionId: id,
              note: '',
              createdAt: now()
            })
            .run()
        }
      },
      expenses: async (args) => {
        const { from, to } = range.parse(args)
        return this.expensesIn(from, to)
      },
      createExpense: async (input) => {
        const data = expenseInputSchema.parse(input)
        return this.toExpense(
          this.db
            .insert(expenses)
            .values({ ...data, id: newId(), createdAt: now() })
            .returning()
            .get()
        )
      },
      updateExpense: async (args) => {
        const { id, patch } = updateArgs(expensePatchSchema).parse(args)
        const row = this.db.update(expenses).set(patch).where(eq(expenses.id, id)).returning().get()
        if (!row) throw new NotFoundError('Витрата', id)
        return this.toExpense(row)
      },
      removeExpense: async (id) => {
        this.db
          .delete(expenses)
          .where(eq(expenses.id, idArg.parse(id)))
          .run()
      },
      withdrawals: async (args) => {
        const q = z
          .object({ from: z.number().optional(), to: z.number().optional() })
          .parse(args ?? {})
        return this.db
          .select()
          .from(withdrawals)
          .where(
            and(
              q.from !== undefined ? gte(withdrawals.at, q.from) : undefined,
              q.to !== undefined ? lte(withdrawals.at, q.to) : undefined
            )
          )
          .orderBy(desc(withdrawals.at))
          .all()
          .map((w) => this.toWithdrawal(w))
      },
      createWithdrawal: async (input) => {
        const data = withdrawalInputSchema.parse(input)
        // Empty «Надійшло» = auto; never negative (fee bigger than the amount gives 0, not a minus).
        const received = data.received ?? Math.max(0, r2((data.amount - data.fee) * data.rate))
        return this.toWithdrawal(
          this.db
            .insert(withdrawals)
            .values({ ...data, received, id: newId(), createdAt: now() })
            .returning()
            .get()
        )
      },
      updateWithdrawal: async (args) => {
        const { id, patch } = updateArgs(withdrawalPatchSchema).parse(args)
        const cur = this.db.select().from(withdrawals).where(eq(withdrawals.id, id)).get()
        if (!cur) throw new NotFoundError('Виплата', id)
        const next = { ...cur, ...patch }
        // null = the field was cleared → auto; undefined = untouched → recompute only when inputs changed.
        const recompute =
          patch.received === null ||
          (patch.received === undefined &&
            (patch.amount !== undefined || patch.fee !== undefined || patch.rate !== undefined))
        const received =
          patch.received ??
          (recompute ? Math.max(0, r2((next.amount - next.fee) * next.rate)) : cur.received)
        const row = this.db
          .update(withdrawals)
          .set({ ...patch, received: received ?? 0 })
          .where(eq(withdrawals.id, id))
          .returning()
          .get()
        return this.toWithdrawal(row!)
      },
      removeWithdrawal: async (id) => {
        this.db
          .delete(withdrawals)
          .where(eq(withdrawals.id, idArg.parse(id)))
          .run()
      },
      ...this.otherIncome.api(),
      ...this.living.api()
    }
  }
}
