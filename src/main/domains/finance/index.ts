/**
 * Finance hub backend. Contract income is derived from paid contract payments minus the contract/platform fee
 * (never entered twice); other income lives in its own part (`other-income.ts`). Regular payments (`subscriptions`)
 * are recurring templates; marking one paid for a month creates an expense. «На життя» limits — `living.ts`.
 */

import { and, asc, desc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { FinanceApi } from '@shared/api'
import {
  expenseInputSchema,
  financeOverviewQuerySchema,
  expensePatchSchema,
  monthQuerySchema,
  subscriptionInputSchema,
  subscriptionPatchSchema,
  withdrawalInputSchema,
  withdrawalPatchSchema
} from '@shared/domain/finance'
import { monthKeySchema } from '@shared/domain/common'
import { credentials, expenses, subscriptions, withdrawals } from '../../db/schema'
import { newId, now, NotFoundError } from '../../core/util'
import { idArg, updateArgs } from '../context'
import { monthKey, monthRange, r2 } from './money'
import { FinanceReports } from './hub-reports'
import { switchedOn } from './switched-on'

export { monthKey, monthRange } from './money'

export class FinanceModule extends FinanceReports {
  /* ───────── API ───────── */

  api(): FinanceApi {
    const range = z.object({ from: z.number(), to: z.number() })
    return {
      overview: async (args) => this.overview(financeOverviewQuerySchema.parse(args)?.month),
      month: async (args) => this.month(monthQuerySchema.parse(args).month),
      income: async (args) => {
        const { from, to } = range.parse(args)
        return this.income(from, to, this.book())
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
        const cur = this.db.select().from(subscriptions).where(eq(subscriptions.id, id)).get()
        if (!cur) throw new NotFoundError('Регулярний платіж', id)
        const row = this.db
          .update(subscriptions)
          .set({ ...patch, ...switchedOn(cur, patch), updatedAt: now() })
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
          // My past expenses stay (history), whatever the payment is now — it may have been mine before «Платить
          // клієнт» was switched on. Only the client's marks go: they were never expenses of mine.
          this.db
            .delete(expenses)
            .where(and(eq(expenses.subscriptionId, subId), eq(expenses.clientPaid, true)))
            .run()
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
            month: monthKeySchema,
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
        // The mark of the month is found by the month it was made for, never by the expense's date.
        const existing = this.db
          .select()
          .from(expenses)
          .where(and(eq(expenses.subscriptionId, id), eq(expenses.regularMonth, month)))
          .orderBy(asc(expenses.createdAt))
          .get()
        if (!paid) {
          // Only the record the row shows: nothing of another month, whatever its date.
          if (existing) this.db.delete(expenses).where(eq(expenses.id, existing.id)).run()
          return
        }
        if (existing) {
          // Already paid: only the amount changes — the title, note, category and date the person edited stay.
          if (amount !== undefined && amount !== existing.amount)
            this.db.update(expenses).set({ amount }).where(eq(expenses.id, existing.id)).run()
          return
        }
        this.db
          .insert(expenses)
          .values({
            id: newId(),
            title: sub.title,
            amount: amount ?? sub.amount,
            currency: sub.currency,
            category: sub.category,
            at: row?.dueAt ?? monthRange(month)[0],
            subscriptionId: id,
            regularMonth: month,
            // Whose money it is, as of this mark: switching the payment later leaves this month as it is.
            clientPaid: !sub.ownExpense,
            note: '',
            createdAt: now()
          })
          .run()
      },
      expenses: async (args) => {
        const { from, to } = range.parse(args)
        return this.expensesIn(from, to, this.book())
      },
      createExpense: async (input) => {
        const data = expenseInputSchema.parse(input)
        return this.toExpense(
          this.db
            .insert(expenses)
            .values({
              ...data,
              // Linked to a regular payment by hand: it pays the month of its date, and stays that month's.
              regularMonth: data.subscriptionId ? monthKey(data.at) : null,
              clientPaid: this.paidByClient(data.subscriptionId),
              id: newId(),
              createdAt: now()
            })
            .returning()
            .get()
        )
      },
      updateExpense: async (args) => {
        const { id, patch } = updateArgs(expensePatchSchema).parse(args)
        const cur = this.db.select().from(expenses).where(eq(expenses.id, id)).get()
        if (!cur) throw new NotFoundError('Витрата', id)
        // A new date keeps the month the payment was marked for; only linking to another payment (or unlinking) does.
        const relinked =
          patch.subscriptionId !== undefined && patch.subscriptionId !== cur.subscriptionId
        const regularMonth = relinked
          ? patch.subscriptionId
            ? monthKey(patch.at ?? cur.at)
            : null
          : cur.regularMonth
        const clientPaid = relinked
          ? this.paidByClient(patch.subscriptionId ?? null)
          : cur.clientPaid
        const row = this.db
          .update(expenses)
          .set({ ...patch, regularMonth, clientPaid })
          .where(eq(expenses.id, id))
          .returning()
          .get()
        return this.toExpense(row!)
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

export type { CreditPurchases } from './hub-store'
