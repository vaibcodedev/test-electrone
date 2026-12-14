import { and, asc, desc, eq, gte, isNotNull, lte } from 'drizzle-orm'
import { afterFee, type Currency } from '@shared/domain/crm'
import { RateBook } from '@shared/domain/finance'
import type {
  Expense,
  ExpenseCategory,
  ExpenseInputCategory,
  IncomeRow,
  Subscription,
  SubscriptionCredential,
  SubscriptionPeriod,
  Withdrawal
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
import type { ExchangeRate, RatePrices } from '@shared/domain/exchange-rates'
import type { Orm } from '../../db/client'
import type { ModuleContext } from '../context'
import { OtherIncome } from './other-income'
import { Living } from './living'
import { Debts } from './debts'
import { Plans } from './plans'
import { RecordRates, type RateNeed } from './record-rates'
import { planImpact } from './delete-impact'

/** What Фінанси reads from Фріланс (the composition root hands the freelance module): bid credits bought. */
export interface CreditPurchases {
  creditPurchases(from: number, to: number): { currency: Currency; cost: number; at: number }[]
}

/** The rates the composition root hands (the rates service keeps them); none — plans and sums count without them. */
export interface AutoRates {
  /** The latest bank rates: the plans and forms. */
  autoRates(): ExchangeRate[]
  /** The rates of past days (yyyy-mm-dd → against UAH): every sum in the base currency (convert.ts). */
  days?(): ReadonlyMap<string, readonly RatePrices[]>
}

const NO_AUTO_RATES: AutoRates = { autoRates: () => [] }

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
  /** The rate fixed on incomes, expenses and paid stages (the rates service fills them in). */
  readonly recordRates: RecordRates

  constructor(
    protected readonly m: ModuleContext,
    protected readonly freelance: CreditPurchases,
    private readonly rates: AutoRates = NO_AUTO_RATES
  ) {
    this.otherIncome = new OtherIncome(m, () => this.book())
    this.recordRates = new RecordRates(m.db, (base) => this.rateNeeds(base))
    // The plans keep money already paid from «Уже відкладено» taken when a debt's history changes for good.
    this.debts = new Debts(m, {
      beforePurge: (id) => this.plans.beforeDebtPurge(id),
      entryEdited: (before, after) => this.plans.repaymentEdited(before, after)
    })
    this.living = new Living(
      m,
      (from, to) => this.expensesIn(from, to, this.book()),
      () => this.plans.settings().baseCurrency
    )
    this.plans = new Plans(m, {
      contractIncome: (from, to) => this.income(from, to),
      expensesIn: (from, to) => this.expensesIn(from, to),
      creditPurchases: (from, to) => this.freelance.creditPurchases(from, to),
      livingLimits: () => this.living.limits(),
      debts: () => this.debts.forPlans(),
      repayments: (since) => this.debts.repaymentsSince(since),
      autoRates: () => rates.autoRates()
    })
    // What deleting a plan takes along (its contributions). Set here, not in plans/: the plan descriptor is owned there,
    // and this is the same finance domain — move it into the descriptor with the next change of plans/store.ts.
    this.plans.descriptor.deleteImpact = (ids) => planImpact(m.db.orm, ids)
  }

  protected get db(): Orm {
    return this.m.db.orm
  }

  /** Sums in the base currency of the plans, each amount at the rate of its day (convert.ts). */
  book(): RateBook {
    return new RateBook(this.plans.settings().baseCurrency, this.rates.days?.() ?? new Map())
  }

  /**
   * Amounts counted in the base that are no records with a rate of their own: connects, interest and fees of debts, and
   * withdrawal fees (a withdrawal into the base has its own rate).
   */
  private rateNeeds(base: Currency): RateNeed[] {
    const end = Number.MAX_SAFE_INTEGER
    const out: RateNeed[] = []
    for (const c of this.freelance.creditPurchases(0, end))
      if (c.currency !== base) out.push({ currency: c.currency, at: c.at, side: 'buy' })
    for (const e of this.debts.chargesIn(0, end))
      if (e.currency !== base) out.push({ currency: e.currency, at: e.at, side: 'buy' })
    for (const w of this.db.select().from(withdrawals).all())
      if (w.fee > 0 && w.currency !== base && w.receivedCurrency !== base)
        out.push({ currency: w.currency as Currency, at: w.at, side: 'sell' })
    return out
  }

  /* ───────── income ───────── */

  /**
   * Contract income paid in [from, to]: each stage net of the fee fixed when it was paid (`payments.feePercent`; an
   * older stage without one — the project's or platform's fee now). A project in the trash still counts until it is
   * deleted for good: the money came, past months and «Гроші на платформах» must not change.
   */
  income(from: number, to: number, book?: RateBook): IncomeRow[] {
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
      .where(and(eq(payments.status, 'paid'), gte(payments.paidAt, from), lte(payments.paidAt, to)))
      .orderBy(desc(payments.paidAt))
      .all()
      .map((r) => {
        const feePercent = r.pay.feePercent ?? r.feePercent ?? r.platformFee ?? 0
        const { fee, net } = afterFee(r.pay.amount, feePercent)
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
          net,
          currency: r.pay.currency as Currency,
          paidAt: r.pay.paidAt!,
          ...(book && {
            inBase: book.row(net, r.pay.currency, r.pay.paidAt!, 'sell', r.pay)
          })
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

  /**
   * Whether an expense linked to `subscriptionId` is a client's mark: its payment is «Платить клієнт» at the moment
   * the mark is made. Stored on the expense (`clientPaid`) — switching the payment later never rewrites past months.
   */
  protected paidByClient(subscriptionId: string | null): boolean {
    if (!subscriptionId) return false
    const s = this.db
      .select({ own: subscriptions.ownExpense })
      .from(subscriptions)
      .where(eq(subscriptions.id, subscriptionId))
      .get()
    return s ? !s.own : false
  }

  /**
   * My expenses in [from, to]: everything but the paid marks a client paid (`clientPaid`, fixed when marked), plus
   * interest and fees of my debts (derived from their history, read-only here). Every sum of expenses (month report,
   * chart, weekly review, «На життя», the «Витрати» list) reads this, so a client's mark is never counted and a debt's
   * interest is counted once.
   */
  expensesIn(from: number, to: number, book?: RateBook): Expense[] {
    const own = this.db
      .select()
      .from(expenses)
      .where(and(gte(expenses.at, from), lte(expenses.at, to), eq(expenses.clientPaid, false)))
      .all()
      .map((e) => this.toExpense(e, book))
    const charges = this.debts
      .chargesIn(from, to)
      .map((e) => (book ? { ...e, inBase: book.row(e.amount, e.currency, e.at, 'buy') } : e))
    return [...own, ...charges].sort((a, b) => b.at - a.at)
  }

  /** `book` — with the expense in the base currency at the rate of its day. */
  protected toExpense(r: typeof expenses.$inferSelect, book?: RateBook): Expense {
    return {
      ...(book && { inBase: book.row(r.amount, r.currency, r.at, 'buy', r) }),
      id: r.id,
      title: r.title,
      amount: r.amount,
      currency: r.currency as Currency,
      category: r.category as ExpenseCategory,
      at: r.at,
      subscriptionId: r.subscriptionId,
      regularMonth: r.regularMonth,
      debtId: null,
      note: r.note,
      createdAt: r.createdAt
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
