import { and, asc, desc, eq, gte, isNotNull, isNull, lte } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import {
  type Expense,
  type ExpenseCategory,
  type ExpenseInputCategory,
  type IncomeRow,
  type Subscription,
  type SubscriptionCredential,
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
import { type ModuleContext } from '../context'
import { r2 } from './money'
import { OtherIncome } from './other-income'
import { Living } from './living'
import { Debts } from './debts'
import { Plans } from './plans'

/** What Фінанси reads from Фріланс (the composition root hands the freelance module): bid credits bought. */
export interface CreditPurchases {
  creditPurchases(from: number, to: number): { currency: Currency; cost: number }[]
}

/** Finance rows: contract income, regular payments, expenses, withdrawals. */
export abstract class FinanceStore {
  /** Income besides contracts: one-off and regular. */
  readonly otherIncome: OtherIncome
  /** «На життя» limits. */
  readonly living: Living
  /** Борги: a registry entity of its own (`debts` namespace); its interest joins the month's expenses. */
  readonly debts: Debts
  /** Фінплани: a registry entity of its own (`plans` namespace); reads the rest of Фінанси through `PlanSources`. */
  readonly plans: Plans

  constructor(
    protected readonly m: ModuleContext,
    protected readonly freelance: CreditPurchases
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

  protected get db(): Orm {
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

  protected toSub(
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
  protected credentialLinks(): Map<string, SubscriptionCredential> {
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

  protected toExpense(r: typeof expenses.$inferSelect): Expense {
    return {
      ...r,
      currency: r.currency as Currency,
      category: r.category as ExpenseCategory,
      debtId: null
    }
  }

  protected toWithdrawal(r: typeof withdrawals.$inferSelect): Withdrawal {
    return {
      ...r,
      currency: r.currency as Currency,
      receivedCurrency: r.receivedCurrency as Currency
    }
  }
}
