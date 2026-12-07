import type { ReactElement } from 'react'
import { type Debt } from '@shared/domain/debts'
import { fmtDay, fmtMoneyWrap } from '@/lib/format/format'
import { ProgressLine } from '@/components/common/data/progress-line'
import { monthName, currentMonth } from '@/lib/format/month'

/** Balance, status and this month's payment: the head of the record. */
export function BalanceBlock({ debt: d }: { debt: Debt }): ReactElement {
  // A narrow pane breaks before the currency, never inside «грн».
  const money = (n: number): string => fmtMoneyWrap(n, d.currency)
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-ink-foreground">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-body font-medium text-ink-muted">
          {d.status === 'overpaid'
            ? 'Переплата'
            : d.direction === 'owe'
              ? 'Залишок боргу'
              : 'Вам винні'}
        </span>
        <span className="text-meta text-ink-muted">
          {d.status === 'closed' && d.closedAt
            ? `Закрито ${fmtDay(d.closedAt)}`
            : d.nextDueAt
              ? `Наступний платіж ${fmtDay(d.nextDueAt)}`
              : null}
        </span>
      </div>
      <span className="font-display text-stat leading-none tabular-nums wrap-anywhere">
        {money(Math.abs(d.balance))}
      </span>
      {d.charged > 0 && (
        <span className="text-caption text-ink-muted">
          {`Відсотки й комісії з початку обліку: ${money(d.charged)}`}
        </span>
      )}
      {d.required !== null &&
        d.status === 'open' &&
        (d.paidByStart ? (
          <span className="text-caption text-ink-muted">
            {`За ${monthName(currentMonth())}: платіж сплачено до «Станом на» — він уже в залишку.`}
          </span>
        ) : (
          <ProgressLine
            tone="ink"
            continuous
            value={Math.min(d.paidThisMonth, d.required)}
            total={d.required}
            label={`За ${monthName(currentMonth())}: сплачено ${money(d.paidThisMonth)} з ≈ ${money(d.required)}`}
          />
        ))}
    </div>
  )
}
