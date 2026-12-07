import { useMemo, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Plus } from 'lucide-react'
import type { Currency } from '@shared/domain/crm'
import type { MonthReport } from '@shared/domain/finance'
import { fmtPercent } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { MoneyValue } from '@/components/common/data/money-value'
import { SectionLabel } from '@/components/common/data/section-label'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { CardState } from '../../card-state'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { noneInMonth } from '../../../model/month-texts'
import { RowsSkeleton } from '../rows-skeleton'

type CategoryRow = { label: string; amount: number; share: number; rest?: boolean }

/**
 * Each category as a share of the month total (per currency), top 5 + the rest. Every row is
 * labelled, so all bars share one colour: colour by rank repainted a category between months.
 */
export function ExpensesByCategory({
  rows,
  month,
  onAdd,
  className
}: {
  /** undefined while the month report loads. */
  rows: MonthReport['expensesByCategory'] | undefined
  month: string
  onAdd: () => void
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  const groups = useMemo(() => {
    const byCurrency = new Map<Currency, { label: string; amount: number }[]>()
    for (const r of rows ?? []) {
      const list = byCurrency.get(r.currency) ?? []
      list.push({ label: EXPENSE_CATEGORY_LABEL[r.category], amount: r.amount })
      byCurrency.set(r.currency, list)
    }
    return [...byCurrency.entries()].map(([currency, list]) => {
      const sorted = [...list].sort((a, b) => b.amount - a.amount)
      const total = sorted.reduce((sum, x) => sum + x.amount, 0) || 1
      const items: CategoryRow[] = sorted
        .slice(0, 5)
        .map((x) => ({ ...x, share: (x.amount / total) * 100 }))
      const rest = sorted.slice(5).reduce((sum, x) => sum + x.amount, 0)
      if (rest > 0)
        items.push({
          label: 'Решта категорій',
          amount: rest,
          share: (rest / total) * 100,
          rest: true
        })
      return { currency, items }
    })
  }, [rows])
  const percent = (share: number): string =>
    share > 0 && share < 0.5 ? '<1%' : fmtPercent(Math.round(share))

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Витрати за категоріями
        </CardTitle>
        {groups.length > 0 && (
          <CardAction>
            <Button
              variant="subtle"
              size="xs"
              onClick={() => navigate(`/finance/expenses?month=${month}`)}
            >
              Усі витрати
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {!rows ? (
          <RowsSkeleton />
        ) : groups.length === 0 ? (
          <CardState
            text={noneInMonth(month, 'витрат')}
            action={
              <Button variant="subtle" size="xs" onClick={onAdd}>
                <Plus /> Додати витрату
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            {groups.map((g) => (
              <div key={g.currency} className="flex flex-col gap-3">
                {groups.length > 1 && <SectionLabel>{g.currency}</SectionLabel>}
                {g.items.map((r) => (
                  <div key={r.label} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline gap-2 text-body">
                      <span className="min-w-16 flex-1 truncate" title={r.label}>
                        {r.label}
                      </span>
                      <span className="font-medium">
                        <MoneyValue amount={r.amount} currency={g.currency} />
                      </span>
                      <span className="w-10 shrink-0 text-right text-caption text-muted-foreground tabular-nums">
                        {percent(r.share)}
                      </span>
                    </div>
                    <Progress
                      value={r.share}
                      aria-label={`${r.label}: ${percent(r.share)}`}
                      className={cn(
                        'h-1.5',
                        r.rest && '*:data-[slot=progress-indicator]:bg-muted-foreground'
                      )}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
