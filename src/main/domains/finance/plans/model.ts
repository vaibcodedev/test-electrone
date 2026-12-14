/** Plan rows and what plans read from the rest of Фінанси. */

import type { Currency } from '@shared/domain/crm'
import type { ExchangeRate } from '@shared/domain/exchange-rates'
import type { Expense, IncomeRow, LivingLimit } from '@shared/domain/finance'
import {
  PLAN_KIND_LABEL,
  type DebtOrder,
  type Plan,
  type PlanContext,
  type PlanDebt,
  type PlanKind,
  type PlanRepayment
} from '@shared/domain/plans'
import { finPlans } from '../../../db/schema'

export type PlanRow = typeof finPlans.$inferSelect

export const KIND_LABEL: Record<PlanKind, string> = PLAN_KIND_LABEL

export const SETTINGS_ID = 'main'

/** What plans read from the rest of Фінанси (FinanceModule hands its own methods, no globals). */
export interface PlanSources {
  /** Paid contract payments net of the platform fee. */
  contractIncome(from: number, to: number): IncomeRow[]
  /** My expenses (client-paid regular payments left out, debt interest included with `debtId`). */
  expensesIn(from: number, to: number): Expense[]
  creditPurchases(from: number, to: number): { currency: Currency; cost: number }[]
  livingLimits(): LivingLimit[]
  debts(): { owe: PlanDebt[]; owed: PlanContext['owed'] }
  /** Repayments of «Я винен» debts recorded or dated since `since` (closed and trashed debts too). */
  repayments(since: number): PlanRepayment[]
  /** The latest bank rates against UAH (none while «Підтягувати курси автоматично» is off). */
  autoRates(): ExchangeRate[]
}

export function toPlan(r: PlanRow): Plan {
  return {
    id: r.id,
    title: r.title,
    kind: r.kind as PlanKind,
    amount: r.amount,
    currency: r.currency as Currency,
    deadline: r.deadline,
    startMonth: r.startMonth,
    saved: r.saved,
    savedCurrency: (r.savedCurrency as Currency | null) ?? null,
    savedAt: r.savedAt,
    cushionMonths: r.cushionMonths,
    debtIds: r.debtIds ?? null,
    debtOrder: r.debtOrder as DebtOrder,
    note: r.note,
    position: r.position,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  }
}
