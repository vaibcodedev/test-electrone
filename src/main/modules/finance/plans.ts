/**
 * Фінанси › Фінплани: a registry entity (trash, Ctrl+K, pins, links, export) kept away from AI (`aiPrivate`). A plan
 * stores only what was asked; `context` collects the finances the engine counts from (shared/domain/plan-engine), so an
 * answer is never stored and never goes stale. Amounts and titles are never logged.
 */
import { and, asc, eq, gte, isNull, lte, min } from 'drizzle-orm'
import type { PlansApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import {
  livingRows,
  type Expense,
  type ExpenseCategory,
  type IncomeRow,
  type LivingLimit,
  type MoneyByCurrency
} from '@shared/domain/finance'
import {
  addMonths,
  cashBalanceInputSchema,
  cashBalancePatchSchema,
  DEFAULT_PLAN_SETTINGS,
  HISTORY_MONTHS,
  latestDeadline,
  TOO_FAR,
  monthOf,
  planInputSchema,
  planListQuerySchema,
  planPatchSchema,
  planProblem,
  planSettingsPatchSchema,
  planSettingsSchema,
  type CashBalance,
  type DebtOrder,
  type IncomeMode,
  type Plan,
  type PlanContext,
  type PlanDebt,
  type PlanKind,
  type PlanSettings
} from '@shared/domain/plans'
import { fmtMonth } from '@shared/dates'
import {
  cashBalances,
  expenses,
  finPlans,
  incomes,
  planSettings,
  regularIncomes,
  subscriptions,
  withdrawals
} from '../../db/schema'
import type { Orm } from '../../db/client'
import type { EntityDescriptor } from '../../core/registry'
import { SoftRepository } from '../../core/soft-repository'
import { nextPosition, reorder } from '../../core/ordering'
import { newId, now, NotFoundError, UserError } from '../../core/util'
import { idArg, orderedIds, updateArgs, type ModuleContext } from '../context'
import { add, monthRange } from './money'

type PlanRow = typeof finPlans.$inferSelect

const KIND_LABEL: Record<PlanKind, string> = {
  save: 'Відкласти суму',
  payoff: 'Закрити борги',
  cushion: 'Подушка'
}
const SETTINGS_ID = 'main'

/** What plans read from the rest of Фінанси (FinanceModule hands its own methods, no globals). */
export interface PlanSources {
  /** Paid contract payments net of the platform fee. */
  contractIncome(from: number, to: number): IncomeRow[]
  /** My expenses (client-paid regular payments left out, debt interest included with `debtId`). */
  expensesIn(from: number, to: number): Expense[]
  creditPurchases(from: number, to: number): { currency: Currency; cost: number }[]
  livingLimits(): LivingLimit[]
  debts(): { owe: PlanDebt[]; owed: PlanContext['owed'] }
}

function toPlan(r: PlanRow): Plan {
  return {
    id: r.id,
    title: r.title,
    kind: r.kind as PlanKind,
    amount: r.amount,
    currency: r.currency as Currency,
    deadline: r.deadline,
    startMonth: r.startMonth,
    saved: r.saved,
    cushionMonths: r.cushionMonths,
    debtIds: r.debtIds ?? null,
    debtOrder: r.debtOrder as DebtOrder,
    note: r.note,
    position: r.position,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  }
}

export class Plans {
  readonly descriptor: EntityDescriptor
  private readonly repo: SoftRepository<PlanRow, Plan>

  constructor(
    private readonly m: ModuleContext,
    private readonly sources: PlanSources
  ) {
    this.descriptor = {
      type: 'finplan',
      table: finPlans,
      // Goals and sums of a person's money never go to an AI provider (chat ШІ, tag suggestions).
      aiPrivate: true,
      searchDoc: (r) => ({ title: r.title, body: r.note }),
      summary: (r) => ({
        title: r.title,
        subtitle: `${KIND_LABEL[r.kind as PlanKind] ?? 'Фінплан'} · до ${fmtMonth(r.deadline)}`
      }),
      // Back from the trash it goes last: plans made meanwhile keep the money they were promised.
      onRestore: (r) => {
        this.db
          .update(finPlans)
          .set({ position: nextPosition(this.m.db, finPlans.position, isNull(finPlans.deletedAt)) })
          .where(eq(finPlans.id, r.id))
          .run()
      },
      // The plan's question in words; the answer is computed in the app and isn't exported.
      exportBody: (r) => {
        const p = toPlan(r as PlanRow)
        return [
          '## План',
          '',
          `- Тип: ${KIND_LABEL[p.kind]}`,
          ...(p.kind !== 'payoff' && p.amount ? [`- Сума: ${p.amount} ${p.currency}`] : []),
          ...(p.cushionMonths ? [`- Місяців обов’язкових витрат: ${p.cushionMonths}`] : []),
          // A cushion of N months and a payoff plan count in the base currency.
          ...(p.saved
            ? [
                `- Уже відкладено: ${p.saved} ${p.kind === 'payoff' || (p.cushionMonths && !p.amount) ? this.settings().baseCurrency : p.currency}${p.kind === 'payoff' ? ' (на ці борги)' : ''}`
              ]
            : []),
          `- З ${fmtMonth(p.startMonth)} до ${fmtMonth(p.deadline)}`,
          ''
        ]
      }
    }
    this.repo = new SoftRepository<PlanRow, Plan>(m.repo, this.descriptor, (r) => toPlan(r))
  }

  private get db(): Orm {
    return this.m.db.orm
  }

  /** Every live plan by priority. */
  all(): Plan[] {
    return this.repo.listWhere([], [asc(finPlans.position), asc(finPlans.createdAt)])
  }

  /* ───────── assumptions ───────── */

  settings(): PlanSettings {
    const row = this.db.select().from(planSettings).where(eq(planSettings.id, SETTINGS_ID)).get()
    if (!row) return DEFAULT_PLAN_SETTINGS
    // Through the schema: a stored value from an older version can't break the engine.
    const parsed = planSettingsSchema.safeParse({
      baseCurrency: row.baseCurrency,
      incomeMode: row.incomeMode as IncomeMode,
      incomeOwn: row.incomeOwn,
      margin: row.margin,
      rates: row.rates,
      otherSpending: row.otherSpending,
      inHand: row.inHand,
      inHandMonth: row.inHandMonth
    })
    return parsed.success ? parsed.data : DEFAULT_PLAN_SETTINGS
  }

  private setSettings(patch: unknown): PlanSettings {
    const p = planSettingsPatchSchema.parse(patch)
    delete p.inHandMonth
    const next = planSettingsSchema.parse({
      ...this.settings(),
      ...p,
      // Money in hand is for the month it is set in: the month is stamped here, never taken from the caller.
      ...(p.inHand !== undefined ? { inHandMonth: monthOf(now()) } : {})
    })
    next.inHand = [...new Map(next.inHand.map((h) => [h.currency, h])).values()].filter(
      (h) => h.amount > 0
    )
    // One rate row per currency, one spending row per currency: the last one given wins.
    next.rates = [...new Map(next.rates.map((r) => [r.currency, r])).values()].filter(
      (r) => r.currency !== next.baseCurrency && (r.sell !== null || r.buy !== null)
    )
    next.otherSpending = [
      ...new Map(next.otherSpending.map((o) => [o.currency, o])).values()
    ].filter((o) => o.amount > 0)
    const values = { ...next, updatedAt: now() }
    this.db
      .insert(planSettings)
      .values({ id: SETTINGS_ID, ...values })
      .onConflictDoUpdate({ target: planSettings.id, set: values })
      .run()
    return this.settings()
  }

  /* ───────── context for the engine ───────── */

  /** Full past months (oldest first), at most `count`, none before `first` (yyyy-mm; null — no records at all). */
  private fullMonths(count: number, first: string | null, current: string): string[] {
    if (!first) return []
    const out: string[] = []
    for (let k = count; k >= 1; k--) {
      const month = addMonths(current, -k)
      if (month >= first) out.push(month)
    }
    return out
  }

  private firstMonthOf(values: (number | null | undefined)[]): string | null {
    const ts = values.filter((v): v is number => typeof v === 'number')
    return ts.length ? monthOf(Math.min(...ts)) : null
  }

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
          day: r.day,
          active: r.active,
          startedAt: r.startedAt
        })),
      incomeHistory,
      withdrawalFees: [...fee]
        .filter(([, v]) => v.amount > 0)
        .map(([currency, v]) => ({ currency, share: Math.min(1, v.fee / v.amount) })),
      lastRates: [...lastRates].map(([currency, v]) => ({ currency, ...v })),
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
          startedAt: s.startedAt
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
      plans: this.all()
    }
  }

  /** What already happened in the current month: received regular incomes, paid regular payments, living spent. */
  private currentMonth(month: string, limits: LivingLimit[]): PlanContext['current'] {
    const [from, to] = monthRange(month)
    const spent = this.sources.expensesIn(from, to)
    return {
      receivedRegular: this.db
        .select({ id: incomes.regularId })
        .from(incomes)
        .where(eq(incomes.regularMonth, month))
        .all()
        .map((r) => r.id)
        .filter((id): id is string => !!id),
      paidRegular: [
        ...new Set(spent.map((e) => e.subscriptionId).filter((id): id is string => !!id))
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

  private check(p: Parameters<typeof planProblem>[0]): void {
    const problem = planProblem(p)
    if (problem) throw new UserError(problem)
    if (p.deadline > latestDeadline(monthOf(now()))) throw new UserError(TOO_FAR)
  }

  api(): PlansApi {
    return {
      list: async (query) => {
        const q = planListQuerySchema.parse(query ?? {})
        return this.repo.listWhere(
          [],
          [asc(finPlans.position), asc(finPlans.createdAt)],
          q.limit,
          q.offset
        )
      },
      get: async (id) => this.repo.get(idArg.parse(id)),
      create: async (input) => {
        const data = planInputSchema.parse(input)
        this.check(data)
        // A new plan goes last: the plans already there keep the money they were promised.
        const position = nextPosition(this.m.db, finPlans.position, isNull(finPlans.deletedAt))
        return this.repo.insert({ ...data, position })
      },
      update: async (args) => {
        const { id, patch } = updateArgs(planPatchSchema).parse(args)
        const cur = this.repo.get(id)
        if (!cur) throw new NotFoundError('finplan', id)
        this.check({ ...cur, ...patch })
        return this.repo.patch(id, patch)
      },
      remove: async (id) => this.repo.softDelete(idArg.parse(id)),
      reorder: async (ids) => {
        reorder(this.m.db, finPlans, finPlans.id, orderedIds.parse(ids))
      },
      context: async () => this.context(),
      assumptions: async () => this.settings(),
      setAssumptions: async (patch) => this.setSettings(patch),
      balances: async () => this.balances(),
      createBalance: async (input) => {
        const data = cashBalanceInputSchema.parse(input)
        const ts = now()
        const row = this.db
          .insert(cashBalances)
          .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
          .returning()
          .get()
        return { ...row, currency: row.currency as Currency }
      },
      updateBalance: async (args) => {
        const { id, patch } = updateArgs(cashBalancePatchSchema).parse(args)
        const row = this.db
          .update(cashBalances)
          .set({ ...patch, updatedAt: now() })
          .where(eq(cashBalances.id, id))
          .returning()
          .get()
        if (!row) throw new NotFoundError('Залишок', id)
        return { ...row, currency: row.currency as Currency }
      },
      removeBalance: async (id) => {
        this.db
          .delete(cashBalances)
          .where(eq(cashBalances.id, idArg.parse(id)))
          .run()
      }
    }
  }
}
