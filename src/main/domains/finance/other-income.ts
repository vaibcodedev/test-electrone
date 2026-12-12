/**
 * Income besides contracts: one-off entries and regular templates (monthly, weekly, daily). A regular income is only
 * expected; each occurrence becomes an income row when marked «Отримано» (one per occurrence key — marking again only
 * changes the amount), like a regular payment becomes an expense. Contract payments are never stored here.
 */
import { and, asc, desc, eq, gte, isNotNull, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { FinanceApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import {
  incomeInputSchema,
  incomePatchSchema,
  isOccurrence,
  OCCURRENCE_KEY_RE,
  occurrenceDue,
  occurrenceMonth,
  regularIncomeInputSchema,
  regularIncomePatchSchema,
  regularOccurrences,
  type Income,
  type IncomeKind,
  type MoneyByCurrency,
  type RegularIncome,
  type RegularIncomeMonthRow,
  type RegularPeriod
} from '@shared/domain/finance'
import { incomes, regularIncomes } from '../../db/schema'
import type { Orm } from '../../db/client'
import { newId, now, NotFoundError, startOfDay, UserError } from '../../core/util'
import { idArg, updateArgs, type ModuleContext } from '../context'
import { add, MONTH_RE } from './money'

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

/**
 * Switching a regular payment or income back on starts it today (if it started earlier): the months it was off stay as
 * they were instead of filling with «не позначено» again.
 */
export function switchedOn(
  cur: { active: boolean; startedAt: number | null },
  patch: { active?: boolean; startedAt?: number | null }
): { startedAt?: number } {
  if (patch.active !== true || cur.active) return {}
  const today = startOfDay(now())
  const start = patch.startedAt !== undefined ? patch.startedAt : cur.startedAt
  return start === null || start < today ? { startedAt: today } : {}
}

export class OtherIncome {
  constructor(private readonly m: ModuleContext) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  private toIncome(r: typeof incomes.$inferSelect): Income {
    return { ...r, currency: r.currency as Currency, kind: r.kind as IncomeKind }
  }

  private toRegular(r: typeof regularIncomes.$inferSelect): RegularIncome {
    return {
      ...r,
      currency: r.currency as Currency,
      kind: r.kind as IncomeKind,
      period: r.period as RegularPeriod
    }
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

  /** The income received for an occurrence of a regular income (by its key, not by its date). */
  private receivedFor(regularId: string, key: string): typeof incomes.$inferSelect | undefined {
    return (
      this.db
        .select()
        .from(incomes)
        .where(and(eq(incomes.regularId, regularId), eq(incomes.regularKey, key)))
        // The same record the month list shows (the first one, if old duplicates exist).
        .orderBy(asc(incomes.createdAt))
        .get()
    )
  }

  /**
   * Every occurrence of the regular incomes in the month, each with its «Отримано» state, by day. «Received» is the
   * occurrence the mark was made for: a salary whose date was moved to the next month still counts as this month's. A
   * record whose occurrence the schedule no longer has (switched off, another weekday or period, a later start) is
   * still listed, so it can be seen and unmarked.
   */
  regularMonth(month: string): RegularIncomeMonthRow[] {
    const received = this.db
      .select()
      .from(incomes)
      .where(and(isNotNull(incomes.regularId), eq(incomes.regularMonth, month)))
      .orderBy(asc(incomes.createdAt))
      .all()
    const rows: RegularIncomeMonthRow[] = []
    const row = (
      r: RegularIncome,
      key: string,
      dueAt: number,
      got: typeof incomes.$inferSelect | undefined
    ): RegularIncomeMonthRow => ({
      ...r,
      key,
      dueAt,
      incomeId: got?.id ?? null,
      receivedAmount: got?.amount ?? null,
      receivedCurrency: (got?.currency as Currency | undefined) ?? null,
      receivedAt: got?.at ?? null
    })
    for (const r of this.db
      .select()
      .from(regularIncomes)
      .all()
      .map((x) => this.toRegular(x))) {
      // The first record of a key wins, as before (a second one can only be left from long ago).
      const byKey = new Map<string, typeof incomes.$inferSelect>()
      for (const i of received) {
        const key = i.regularKey ?? i.regularMonth
        if (i.regularId === r.id && key && !byKey.has(key)) byKey.set(key, i)
      }
      for (const o of r.active ? regularOccurrences(r, month) : []) {
        rows.push(row(r, o.key, o.dueAt, byKey.get(o.key)))
        byKey.delete(o.key)
      }
      for (const [key, i] of byKey) rows.push(row(r, key, occurrenceDue(key, r.day), i))
    }
    return rows.sort((a, b) => a.dueAt - b.dueAt || a.title.localeCompare(b.title, 'uk'))
  }

  /**
   * «Отримано» for one occurrence: one income per regular income and key, whatever its date. Marking an already
   * received one only changes the amount (the title, note, kind and date the person edited stay); unmarking removes
   * just that occurrence's record. A weekly or daily income is marked only for a day its schedule has.
   */
  private setReceived(id: string, key: string, received: boolean, amount?: number): void {
    const raw = this.db.select().from(regularIncomes).where(eq(regularIncomes.id, id)).get()
    const existing = this.receivedFor(id, key)
    if (!raw && !existing) throw new NotFoundError('Регулярний дохід', id)
    if (!received) {
      if (existing) this.db.delete(incomes).where(eq(incomes.id, existing.id)).run()
      return
    }
    if (existing) {
      if (amount !== undefined && amount !== existing.amount)
        this.db
          .update(incomes)
          .set({ amount, updatedAt: now() })
          .where(eq(incomes.id, existing.id))
          .run()
      return
    }
    const reg = this.toRegular(raw!)
    if (!isOccurrence(reg, key))
      throw new UserError('Цього дня регулярний дохід не очікується — оновіть сторінку.')
    const ts = now()
    this.db
      .insert(incomes)
      .values({
        id: newId(),
        title: reg.title,
        amount: amount ?? reg.amount,
        currency: reg.currency,
        kind: reg.kind,
        at: occurrenceDue(key, reg.day),
        regularId: id,
        regularMonth: occurrenceMonth(key),
        regularKey: key,
        note: '',
        createdAt: ts,
        updatedAt: ts
      })
      .run()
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
            .values({
              ...data,
              id: newId(),
              regularId: null,
              regularMonth: null,
              regularKey: null,
              createdAt: ts,
              updatedAt: ts
            })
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
          .orderBy(desc(regularIncomes.active), asc(regularIncomes.day), asc(regularIncomes.title))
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
        const cur = this.db.select().from(regularIncomes).where(eq(regularIncomes.id, id)).get()
        if (!cur) throw new NotFoundError('Регулярний дохід', id)
        const row = this.db
          .update(regularIncomes)
          .set({ ...patch, ...switchedOn(cur, patch), updatedAt: now() })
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
        const { id, key, received, amount } = z
          .object({
            id: idArg,
            key: z.string().regex(OCCURRENCE_KEY_RE),
            received: z.boolean(),
            // Becomes an income: the same ceiling as incomeInputSchema.amount.
            amount: incomeInputSchema.shape.amount.optional()
          })
          .parse(args)
        this.m.db.tx(() => this.setReceived(id, key, received, amount))
      }
    }
  }
}
