import { useMemo, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Plus } from 'lucide-react'
import { basePlus, type BaseMoney, type MonthInBase } from '@shared/domain/finance'
import { fmtPercent } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { BaseMoneyValue } from '@/components/common/data/base-money'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { CardState } from '../../card-state'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { noneInMonth } from '../../../model/month-texts'
import { RowsSkeleton } from '../rows-skeleton'

type CategoryRow = { label: string; money: BaseMoney; share: number; rest?: boolean }

/**
 * Each category as a share of the month total, top 5 + the rest: every currency in the base one, each amount at the
 * rate of its day (the breakdown in the sum's tooltip). Every row is labelled, so all bars share one colour: colour by
 * rank repainted a category between months.
 */
export function ExpensesByCategory({
  rows,
  month,
  onAdd,
  className
}: {
  /** undefined while the month report loads. */
  rows: MonthInBase['byCategory'] | undefined
  month: string
  onAdd: () => void
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  const items = useMemo((): CategoryRow[] => {
    const sorted = [...(rows ?? [])].sort((a, b) => b.money.total - a.money.total)
    const total = sorted.reduce((sum, x) => sum + Math.max(0, x.money.total), 0) || 1
    const share = (m: BaseMoney): number => (Math.max(0, m.total) / total) * 100
    const out: CategoryRow[] = sorted.slice(0, 5).map((x) => ({
      label: EXPENSE_CATEGORY_LABEL[x.category],
      money: x.money,
      share: share(x.money)
    }))
    const rest = sorted.slice(5).map((x) => x.money)
    if (rest.length) {
      const money = basePlus(rest[0], ...rest.slice(1))
      out.push({ label: 'Решта категорій', money, share: share(money), rest: true })
    }
    return out
  }, [rows])
  const percent = (share: number): string =>
    share > 0 && share < 0.5 ? '<1%' : fmtPercent(Math.round(share))

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Витрати за категоріями
        </CardTitle>
        {items.length > 0 && (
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
        ) : items.length === 0 ? (
          <CardState
            text={noneInMonth(month, 'витрат')}
            action={
              <Button variant="subtle" size="xs" onClick={onAdd}>
                <Plus /> Додати витрату
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((r) => (
              <div key={r.label} className="flex flex-col gap-1.5">
                <div className="flex items-baseline gap-2 text-body">
                  <span className="min-w-16 flex-1 truncate" title={r.label}>
                    {r.label}
                  </span>
                  <span className="font-medium">
                    <BaseMoneyValue money={r.money} className="items-end" />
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
        )}
      </CardContent>
    </Card>
  )
}
