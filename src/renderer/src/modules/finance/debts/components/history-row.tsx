import type { ReactElement } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { type Debt, type DebtEntryRow } from '@shared/domain/debts'
import { fmtDay, fmtMoney, fmtMoneyCompact } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { IconAction } from '@/components/common/actions/icon-action'
import { Confirm } from '@/components/common/feedback/confirm'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { financeRowMenu } from '../../model/menu'
import { entryLabel } from '../model/labels'

export function HistoryRow({
  row: e,
  debt,
  onEdit,
  onRemove
}: {
  row: DebtEntryRow
  debt: Debt
  onEdit: () => void
  onRemove: () => void
}): ReactElement {
  const money = (n: number): string => fmtMoney(n, debt.currency)
  const remove = {
    title: 'Видалити запис історії?',
    description: 'Залишок боргу перерахується. Відновити не можна.',
    confirmLabel: 'Видалити'
  }
  const sign = e.delta > 0 ? '+' : e.delta < 0 ? '−' : ''
  // Big sums shortened (the pane may be 420px wide); the exact ones are in the line below and in «Змінити».
  const compact = (n: number): string => fmtMoneyCompact(n, debt.currency)
  const details = [
    e.kind === 'reconcile' ? `банк показав ${money(e.amount)}` : null,
    e.kind === 'repay' && e.charged > 0 && debt.direction === 'owe'
      ? `з них відсотки й комісії ${money(e.charged)}`
      : null,
    e.kind !== 'reconcile' && Math.abs(e.delta) >= 100_000 ? money(e.amount) : null,
    e.spent && e.spentCurrency ? `купили за ${fmtMoney(e.spent, e.spentCurrency)}` : null,
    e.note || null
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={{ title: entryLabel(e.kind, debt.direction) }}
      ctx={{ onEdit, onRemove, removeConfirm: remove }}
    >
      <li className="flex items-start gap-3 rounded-2xl px-3 py-2 hover:bg-(--tile-hover)">
        <div className="min-w-0 flex-1 wrap-anywhere">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-body font-medium">{entryLabel(e.kind, debt.direction)}</span>
            <span className="text-caption text-muted-foreground tabular-nums">{fmtDay(e.at)}</span>
          </div>
          {details && (
            <div className="line-clamp-2 text-caption text-muted-foreground" title={details}>
              {details}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className={cn('text-body font-medium tabular-nums', e.delta < 0 && 'text-success')}>
            {e.delta === 0 ? '0' : `${sign}${compact(Math.abs(e.delta))}`}
          </span>
          <span className="text-meta text-muted-foreground tabular-nums">{`залишок ${compact(e.balanceAfter)}`}</span>
        </div>
        <div className="flex shrink-0">
          <IconAction label="Змінити" onClick={onEdit}>
            <Pencil />
          </IconAction>
          <Confirm {...remove} onConfirm={onRemove}>
            <IconAction
              label="Видалити запис"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </IconAction>
          </Confirm>
        </div>
      </li>
    </RecordMenu>
  )
}
