/** Debt rows, labels and the hooks plans give debts. */

import type { Currency } from '@shared/domain/crm'
import {
  type DebtDirection,
  type DebtEntry,
  type DebtEntryKind,
  type DebtKind
} from '@shared/domain/debts'
import { debtEntries, debts } from '../../../db/schema'

export type DebtRow = typeof debts.$inferSelect

export type EntryRow = typeof debtEntries.$inferSelect

export const KIND_LABEL: Record<DebtKind, string> = {
  plain: 'без відсотків',
  card: 'кредитка',
  installment: 'розстрочка',
  other: 'позика'
}

export const DIRECTION_LABEL: Record<DebtDirection, string> = { owe: 'Я винен', owed: 'Мені винні' }

export const CHARGE_TITLE: Record<DebtEntryKind, string> = {
  repay: 'Відсотки в платежі',
  borrow: 'Відсотки',
  interest: 'Відсотки',
  fee: 'Комісія',
  reconcile: 'Звірка залишку'
}

export function toEntry(r: EntryRow): DebtEntry {
  return {
    ...r,
    kind: r.kind as DebtEntryKind,
    spentCurrency: (r.spentCurrency as Currency | null) ?? null
  }
}

/** What other parts of Фінанси do when a debt's history changes for good (finance plans keep spent money taken). */
export interface DebtHooks {
  /** Before a debt is purged with its history. */
  beforePurge?(debtId: string): void
  /** After a history entry was changed (inside the same transaction). */
  entryEdited?(
    before: { kind: string; amount: number; createdAt: number },
    after: { kind: string; amount: number; at: number; debtId: string; currency: Currency }
  ): void
}
