import { dayStart } from '@shared/domain/debts'
import { monthOf, type Plan, type PlanContribution, type PlanRepayment } from '@shared/domain/plans'
import { money } from './labels'
import type { FactRow } from './types'

/** History rows shown before «Показати ще». */
export const FACT_FIRST = 8

/**
 * The plan's history, newest first: the contributions of a saving plan, or the repayments of a payoff plan's debts
 * made since the plan exists (a payment dated earlier but entered after it counts too).
 */
export function planFactRows(
  p: Pick<Plan, 'id' | 'kind' | 'debtIds' | 'createdAt' | 'savedAt'>,
  contributions: PlanContribution[],
  repayments: PlanRepayment[]
): FactRow[] {
  const savedAt = p.savedAt ?? null
  if (p.kind !== 'payoff')
    return contributions
      .filter((c) => c.planId === p.id)
      .map((c) => ({
        id: c.id,
        at: c.at,
        amount: c.amount,
        currency: c.currency,
        title: 'Відкладено',
        detail: c.note || null,
        inSaved: savedAt !== null && c.createdAt <= savedAt,
        contribution: c
      }))
      .reverse()
  const mine = p.debtIds ? new Set(p.debtIds) : null
  const since = dayStart(p.createdAt)
  return repayments
    .filter((x) => (!mine || mine.has(x.debtId)) && (x.at >= since || x.createdAt >= p.createdAt))
    .map((x) => ({
      id: x.id,
      at: x.at,
      amount: x.amount,
      currency: x.currency,
      title: `Платіж: ${x.debtTitle}`,
      detail:
        [
          x.charge ? `з них відсотки й комісія ${money(x.charge, x.currency)}` : null,
          x.trashed ? 'борг у кошику' : null
        ]
          .filter(Boolean)
          .join(' · ') || null,
      inSaved: false,
      repayment: x
    }))
    .reverse()
}

/** Rows grouped by their month, in the order they come. */
export function factMonths(rows: readonly FactRow[]): Map<string, FactRow[]> {
  const months = new Map<string, FactRow[]>()
  for (const row of rows) {
    const m = monthOf(row.at)
    months.set(m, [...(months.get(m) ?? []), row])
  }
  return months
}

/** The debts a payoff plan pays into (all of them without a choice); none for another kind. */
export const planDebts = <D extends { id: string }>(
  p: Pick<Plan, 'kind' | 'debtIds'>,
  debts: D[]
): D[] => (p.kind === 'payoff' ? debts.filter((d) => !p.debtIds || p.debtIds.includes(d.id)) : [])
