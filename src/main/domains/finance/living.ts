/**
 * «На життя»: a monthly limit per expense category and currency (the same every month). Purchases are ordinary
 * expenses; the month view compares them with the limits, leaving out what regular payments created.
 */
import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import type { FinanceApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import {
  livingBudget,
  livingLimitInputSchema,
  livingLimitPatchSchema,
  livingRows,
  type Expense,
  type LivingCategory,
  type LivingLimit,
  type LivingMonth,
  type MoneyByCurrency
} from '@shared/domain/finance'
import { livingLimits } from '../../db/schema'
import type { Orm } from '../../db/client'
import { newId, now, NotFoundError, UserError } from '../../core/util'
import { idArg, updateArgs, type ModuleContext } from '../context'
import { add, MONTH_RE, monthRange } from './money'

export type LivingApi = Pick<
  FinanceApi,
  'livingLimits' | 'living' | 'createLivingLimit' | 'updateLivingLimit' | 'removeLivingLimit'
>

const TAKEN = 'Для цієї категорії вже є ліміт у цій валюті — змініть його'

export class Living {
  constructor(
    private readonly m: ModuleContext,
    /** My expenses in a range (client-paid regular payments already left out), each in the base currency too. */
    private readonly expensesIn: (from: number, to: number) => Expense[],
    /** The base currency of the sums: its limits also take other currencies at the rate of their day. */
    private readonly base: () => Currency = () => 'UAH'
  ) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  private toLimit(r: typeof livingLimits.$inferSelect): LivingLimit {
    return { ...r, category: r.category as LivingCategory, currency: r.currency as Currency }
  }

  limits(): LivingLimit[] {
    return this.db
      .select()
      .from(livingLimits)
      .all()
      .map((r) => this.toLimit(r))
  }

  /** The monthly living budget per currency: what finance plans subtract as «на життя». */
  budget(): MoneyByCurrency {
    return livingBudget(this.limits())
  }

  month(month: string): LivingMonth {
    const [from, to] = monthRange(month)
    const limits = this.limits()
    const rows = livingRows(limits, this.expensesIn(from, to), this.base())
    const spent: MoneyByCurrency = {}
    for (const r of rows) add(spent, r.currency, r.spent)
    return { month, rows, budget: livingBudget(limits), spent }
  }

  private assertFree(category: string, currency: string, exceptId?: string): void {
    const clash = this.db
      .select({ id: livingLimits.id })
      .from(livingLimits)
      .where(
        and(
          eq(livingLimits.category, category),
          eq(livingLimits.currency, currency),
          exceptId ? ne(livingLimits.id, exceptId) : undefined
        )
      )
      .get()
    if (clash) throw new UserError(TAKEN)
  }

  api(): LivingApi {
    return {
      livingLimits: async () => this.limits(),
      living: async (args) =>
        this.month(z.object({ month: z.string().regex(MONTH_RE) }).parse(args).month),
      createLivingLimit: async (input) => {
        const data = livingLimitInputSchema.parse(input)
        this.assertFree(data.category, data.currency)
        const ts = now()
        return this.toLimit(
          this.db
            .insert(livingLimits)
            .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
            .returning()
            .get()
        )
      },
      updateLivingLimit: async (args) => {
        const { id, patch } = updateArgs(livingLimitPatchSchema).parse(args)
        const cur = this.db.select().from(livingLimits).where(eq(livingLimits.id, id)).get()
        if (!cur) throw new NotFoundError('Ліміт', id)
        this.assertFree(patch.category ?? cur.category, patch.currency ?? cur.currency, id)
        const row = this.db
          .update(livingLimits)
          .set({ ...patch, updatedAt: now() })
          .where(eq(livingLimits.id, id))
          .returning()
          .get()
        return this.toLimit(row!)
      },
      removeLivingLimit: async (id) => {
        this.db
          .delete(livingLimits)
          .where(eq(livingLimits.id, idArg.parse(id)))
          .run()
      }
    }
  }
}
