/**
 * A debt's history on its record, as Vault's «Історія» lists it (read only): each entry with its date, what it did to
 * the balance and what was left after it. Entries are added on the phone through «Погашення» and «Додати до боргу».
 */
import { entryLabel } from '@/domains/finance/debts/model/labels'
import { DEBT_ENTRY_KINDS, type DebtEntryKind } from '@shared/domain/debts'
import { DEBT_HISTORY_MAX, type SectionData } from '@shared/domain/phone'
import { day, sum } from './helpers'
import type { Block, LedgerRow } from './types'

type Debt = SectionData<'debts'>['items'][number]
type HistoryEntry = NonNullable<Debt['history']>[number]

const isKind = (k: string): k is DebtEntryKind =>
  (DEBT_ENTRY_KINDS as readonly string[]).includes(k)

function row(e: HistoryEntry, d: Debt): LedgerRow {
  const money = (n: number): string => sum(n, d.currency)
  const owe = d.direction !== 'owed'
  const sign = e.delta > 0 ? '+' : e.delta < 0 ? '−' : ''
  const detail = [
    e.kind === 'reconcile' ? `банк показав ${money(e.amount)}` : '',
    e.kind === 'repay' && owe && e.charged > 0
      ? `з них відсотки й комісії ${money(e.charged)}`
      : '',
    e.spent && e.spentCurrency ? `купили за ${sum(e.spent, e.spentCurrency)}` : '',
    e.note
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    key: e.id,
    title: isKind(e.kind) ? entryLabel(e.kind, owe ? 'owe' : 'owed') : e.kind,
    date: day(e.at),
    detail: detail || undefined,
    change: e.delta === 0 ? '0' : `${sign}${money(Math.abs(e.delta))}`,
    down: e.delta < 0,
    after: `залишок ${money(e.balanceAfter)}`
  }
}

/** The history block; none in an older copy or for a debt with no entries yet. */
export function historyBlock(d: Debt): Block[] {
  const list = d.history ?? []
  if (!list.length) return []
  return [
    {
      type: 'ledger',
      label: 'Історія',
      rows: list.map((e) => row(e, d)),
      note:
        list.length >= DEBT_HISTORY_MAX
          ? `Тут останні ${DEBT_HISTORY_MAX} записів — уся історія на комп’ютері.`
          : undefined
    }
  ]
}
