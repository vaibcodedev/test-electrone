import { and, eq, isNull } from 'drizzle-orm'
import { debtEntries, finPlans, planContributions } from '../../db/schema'
import type { Orm } from '../../db/client'
import { idsOwnedBy, impactParts, type ImpactPart } from '../../core/delete-impact'

/**
 * A debt: its history goes with it (deleted with the debt on purge); payoff plans that chose it by name stay, without
 * it. A plan over «every open Я винен» (`debtIds` null) isn't counted: it just covers the debts that remain.
 */
export function debtImpact(orm: Orm, ids: string[]): ImpactPart[] {
  const gone = new Set(ids)
  const plans = orm
    .select({ id: finPlans.id, debtIds: finPlans.debtIds })
    .from(finPlans)
    .where(and(eq(finPlans.kind, 'payoff'), isNull(finPlans.deletedAt)))
    .all()
    .filter((p) => p.debtIds?.some((id) => gone.has(id)))
    .map((p) => p.id)
  return impactParts(
    { kind: 'debtEntry', ids: idsOwnedBy(orm, debtEntries, debtEntries.debtId, ids) },
    { kind: 'plan', ids: plans, detach: true }
  )
}

/** A finance plan: the money put aside for it («Відкласти») goes with it (deleted with the plan on purge). */
export function planImpact(orm: Orm, ids: string[]): ImpactPart[] {
  return impactParts({
    kind: 'contribution',
    ids: idsOwnedBy(orm, planContributions, planContributions.planId, ids)
  })
}
