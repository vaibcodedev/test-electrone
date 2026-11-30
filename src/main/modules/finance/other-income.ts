/**
 * Income besides contracts: one-off entries and monthly templates. A regular income is only expected; it becomes
 * an income row when marked «Отримано» for a month (one per month — marking again replaces it), like a regular
 * payment becomes an expense. Contract payments are never stored here.
 */
import { and, asc, desc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { FinanceApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import {
  dueInMonth,
  incomeInputSchema,
  incomePatchSchema,
  regularIncomeExpected,
  regularIncomeInputSchema,
  regularIncomePatchSchema,
  type Income,
  type IncomeKind,
  type MoneyByCurrency,
  type RegularIncome,
  type RegularIncomeMonthRow
} from '@shared/domain/finance'
import { incomes, regularIncomes } from '../../db/schema'
import type { Orm } from '../../db/client'
import { newId, now, NotFoundError } from '../../core/util'
import { idArg, updateArgs, type ModuleContext } from '../context'
import { add, MONTH_RE, monthRange } from './money'

export type OtherIncomeApi = Pick<
  FinanceApi,
  | 'incomes'
  | 'createIncome'
  | 'updateIncome'
  | 'removeIncome'
  | 'regularIncomes'
  | 'regularIncomeMonth'
  | 'createRegularIncome'
  | 'updateRegularIncome'
  | 'removeRegularIncome'
  | 'setRegularIncomeReceived'
>

export class OtherIncome {
  constructor(private readonly m: ModuleContext) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  private toIncome(r: typeof incomes.$inferSelect): Income {
    return { ...r, currency: r.currency as Currency, kind: r.kind as IncomeKind }
  }

  private toRegular(r: typeof regularIncomes.$inferSelect): RegularIncome {
    return { ...r, currency: r.currency as Currency, kind: r.kind as IncomeKind }
  }

  /** Incomes dated in [from, to], newest first. */
  incomesIn(from: number, to: number): Income[] {
    return this.db
      .select()
      .from(incomes)
      .where(and(gte(incomes.at, from), lte(incomes.at, to)))
      .orderBy(desc(incomes.at))
      .all()
      .map((r) => this.toIncome(r))
  }

  /** Sum of other income in [from, to] per currency. */
  totalIn(from: number, to: number): MoneyByCurrency {
    const out: MoneyByCurrency = {}
    for (const i of this.incomesIn(from, to)) add(out, i.currency, i.amount)
    return out
  }

  /** Regular incomes expected in the month (or received there), each with its «Отримано» state. */
  regularMonth(month: string): RegularIncomeMonthRow[] {
    const [from, to] = monthRange(month)
    const received = this.db
      .select()
      .from(incomes)
      .where(and(gte(incomes.at, from), lte(incomes.at, to)))
      .all()
      .filter((i) => i.regularId)
    return this.db
      .select()
      .from(regularIncomes)
      .orderBy(asc(regularIncomes.day), asc(regularIncomes.title))
      .all()
      .map((r) => this.toRegular(r))
      .flatMap((r) => {
        const got = received.find((i) => i.regularId === r.id)
        if (!regularIncomeExpected(r, month, !!got)) return []
        return [
          {
            ...r,
            dueAt: dueInMonth(month, r.day),
            incomeId: got?.id ?? null,
            receivedAmount: got?.amount ?? null
          }
        ]
      })
  }

  private setReceived(id: string, month: string, received: boolean, amount?: number): void {
    const row = this.regularMonth(month).find((r) => r.id === id)
    const raw = row
      ? undefined
      : this.db.select().from(regularIncomes).where(eq(regularIncomes.id, id)).get()
    if (!row && !raw) throw new NotFoundError('Регулярний дохід', id)
    const reg = row ?? this.toRegular(raw!)
    const [from, to] = monthRange(month)
    this.m.db.tx(() => {
      // One income per month: marking again replaces the previous one instead of adding a second.
      this.db
        .delete(incomes)
        .where(and(eq(incomes.regularId, id), gte(incomes.at, from), lte(incomes.at, to)))
        .run()
      if (!received) return
      const ts = now()
      this.db
        .insert(incomes)
        .values({
          id: newId(),
          title: reg.title,
          amount: amount ?? reg.amount,
          currency: reg.currency,
          kind: reg.kind,
          at: row?.dueAt ?? dueInMonth(month, reg.day),
          regularId: id,
          note: '',
          createdAt: ts,
          updatedAt: ts
        })
        .run()
    })
  }

  api(): OtherIncomeApi {
    const range = z.object({ from: z.number(), to: z.number() })
    return {
      incomes: async (args) => {
        const { from, to } = range.parse(args)
        return this.incomesIn(from, to)
      },
      createIncome: async (input) => {
        const data = incomeInputSchema.parse(input)
        const ts = now()
        return this.toIncome(
          this.db
            .insert(incomes)
            .values({ ...data, id: newId(), regularId: null, createdAt: ts, updatedAt: ts })
            .returning()
            .get()
        )
      },
      updateIncome: async (args) => {
        const { id, patch } = updateArgs(incomePatchSchema).parse(args)
        const row = this.db
          .update(incomes)
          .set({ ...patch, updatedAt: now() })
          .where(eq(incomes.id, id))
          .returning()
          .get()
        if (!row) throw new NotFoundError('Дохід', id)
        return this.toIncome(row)
      },
      removeIncome: async (id) => {
        this.db
          .delete(incomes)
          .where(eq(incomes.id, idArg.parse(id)))
          .run()
      },
      regularIncomes: async () =>
        this.db
          .select()
          .from(regularIncomes)
          .orderBy(desc(regularIncomes.active), asc(regularIncomes.day))
          .all()
          .map((r) => this.toRegular(r)),
      regularIncomeMonth: async (args) =>
        this.regularMonth(z.object({ month: z.string().regex(MONTH_RE) }).parse(args).month),
      createRegularIncome: async (input) => {
        const data = regularIncomeInputSchema.parse(input)
        const ts = now()
        return this.toRegular(
          this.db
            .insert(regularIncomes)
            .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
            .returning()
            .get()
        )
      },
      updateRegularIncome: async (args) => {
        const { id, patch } = updateArgs(regularIncomePatchSchema).parse(args)
        const row = this.db
          .update(regularIncomes)
          .set({ ...patch, updatedAt: now() })
          .where(eq(regularIncomes.id, id))
          .returning()
          .get()
        if (!row) throw new NotFoundError('Регулярний дохід', id)
        return this.toRegular(row)
      },
      // Received incomes stay (history, month sums); they keep regularId as a plain marker.
      removeRegularIncome: async (id) => {
        this.db
          .delete(regularIncomes)
          .where(eq(regularIncomes.id, idArg.parse(id)))
          .run()
      },
      setRegularIncomeReceived: async (args) => {
        const { id, month, received, amount } = z
          .object({
            id: idArg,
            month: z.string().regex(MONTH_RE),
            received: z.boolean(),
            // Becomes an income: the same ceiling as incomeInputSchema.amount.
            amount: incomeInputSchema.shape.amount.optional()
          })
          .parse(args)
        this.setReceived(id, month, received, amount)
      }
    }
  }
}
