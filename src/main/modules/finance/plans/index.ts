/**
 * Фінанси › Фінплани: a registry entity (trash, Ctrl+K, pins, links, export) kept away from AI (`aiPrivate`). A plan
 * stores only what was asked; `context` collects the finances the engine counts from (shared/domain/plan-engine), so an
 * answer is never stored and never goes stale. Amounts and titles are never logged. «Відкласти» are facts of their own
 * (`plan_contributions`); a payoff plan's «Внести платіж» is a repayment in Борги, never a second record of that money.
 */

import { asc, eq, isNull } from 'drizzle-orm'
import type { PlansApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import {
  cashBalanceInputSchema,
  cashBalancePatchSchema,
  planContributionInputSchema,
  planContributionPatchSchema,
  planInputSchema,
  planListQuerySchema,
  planPatchSchema
} from '@shared/domain/plans'
import { cashBalances, finPlans, planContributions } from '../../../db/schema'
import { nextPosition, reorder } from '../../../core/ordering'
import { newId, now, NotFoundError, UserError } from '../../../core/util'
import { idArg, orderedIds, updateArgs } from '../../context'
import { PlansContext } from './context'

export class Plans extends PlansContext {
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
        return this.repo.insert({
          ...data,
          savedCurrency: data.savedCurrency ?? this.targetCurrency(data),
          savedAt: now(),
          savedAuto: false,
          position
        })
      },
      update: async (args) => {
        const { id, patch } = updateArgs(planPatchSchema).parse(args)
        const cur = this.repo.get(id)
        if (!cur) throw new NotFoundError('finplan', id)
        // A currency alone would read the stored figure in another currency: it comes with the amount it is for.
        if (
          patch.savedCurrency !== undefined &&
          patch.saved === undefined &&
          cur.saved > 0 &&
          patch.savedCurrency !== (cur.savedCurrency ?? this.targetCurrency(cur))
        )
          throw new UserError('Валюту «Уже відкладено» змінюйте разом із сумою')
        // A new kind or other debts change which payments come off «Уже відкладено»: it is restated first, so money
        // already paid stays taken (every write path — the form, an option, «Скасувати» — goes through here or afterRevert).
        const potMoves =
          (patch.kind !== undefined && patch.kind !== cur.kind) ||
          (patch.debtIds !== undefined &&
            JSON.stringify(patch.debtIds) !== JSON.stringify(cur.debtIds))
        let restated: { saved: number; savedCurrency: Currency; savedAt: number } | null = null
        if (potMoves && patch.saved === undefined && this.hasPot(cur)) {
          restated = this.restate(cur)
          if (!restated)
            throw new UserError(
              'Спершу вкажіть курси в плані: без них не видно, скільки лишилось в «Уже відкладено»'
            )
        }
        const next = { ...cur, ...patch, ...(restated ?? {}) }
        this.check(next)
        // «Уже відкладено» keeps its currency when the kind or the currency changes; an empty one follows the target.
        const savedCurrency =
          next.saved > 0 || patch.savedCurrency
            ? (patch.savedCurrency ??
              restated?.savedCurrency ??
              cur.savedCurrency ??
              this.targetCurrency(cur))
            : this.targetCurrency(next)
        return this.repo.patch(id, {
          ...patch,
          ...(restated ?? {}),
          savedCurrency,
          // Stated anew: what was put aside or paid before now is inside the figure.
          ...(patch.saved !== undefined
            ? { savedAt: now(), savedAuto: false }
            : restated
              ? { savedAuto: true }
              : {})
        })
      },
      contribute: async (input) => {
        const data = planContributionInputSchema.parse(input)
        this.checkContribution(data.planId, data.at)
        const ts = now()
        const row = this.db
          .insert(planContributions)
          .values({ ...data, id: newId(), createdAt: ts, updatedAt: ts })
          .returning()
          .get()
        this.repo.touch(data.planId)
        return { ...row, currency: row.currency as Currency }
      },
      updateContribution: async (args) => {
        const { id, patch } = updateArgs(planContributionPatchSchema).parse(args)
        const cur = this.db
          .select()
          .from(planContributions)
          .where(eq(planContributions.id, id))
          .get()
        if (!cur) throw new NotFoundError('Внесок', id)
        this.checkContribution(cur.planId, patch.at ?? cur.at, false)
        this.checkNotInSaved(cur)
        const row = this.db
          .update(planContributions)
          .set({ ...patch, updatedAt: now() })
          .where(eq(planContributions.id, id))
          .returning()
          .get()!
        this.repo.touch(cur.planId)
        return { ...row, currency: row.currency as Currency }
      },
      removeContribution: async (id) => {
        const cur = this.db
          .select()
          .from(planContributions)
          .where(eq(planContributions.id, idArg.parse(id)))
          .get()
        if (!cur) return
        this.checkNotInSaved(cur)
        this.db.delete(planContributions).where(eq(planContributions.id, cur.id)).run()
        this.repo.touch(cur.planId)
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

export type { PlanSources } from './model'
