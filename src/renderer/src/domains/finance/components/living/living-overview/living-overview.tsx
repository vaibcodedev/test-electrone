import { useMemo, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { KEEP_PERIOD, useApi } from '@/api/query'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { monthName } from '@/lib/format/month'
import { NO_ROWS, share, totalsText } from '../../../model/living'
import { LimitTitle } from '../limit-title'
import { LimitProgress } from '../limit-progress'
import { OtherCurrencies } from '../other-currencies'

/**
 * The overview's compact «На життя»: the fullest limits (over-limit first), a link to all of them. Nothing at all
 * while no limit is set — the overview doesn't push a feature nobody uses; Витрати offers it.
 */
export function LivingOverview({
  month,
  className
}: {
  month: string
  className?: string
}): ReactElement | null {
  const navigate = useNavigate()
  const { data } = useApi('finance', 'living', { month }, KEEP_PERIOD)
  const top = useMemo(
    () => [...(data?.rows ?? NO_ROWS)].sort((a, b) => share(b) - share(a)).slice(0, 6),
    [data]
  )
  if (!data || data.rows.length === 0) return null
  const rest = data.rows.length - top.length
  return (
    <Card className={cn('@container', className)}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          На життя за {monthName(month)}
        </CardTitle>
        <CardDescription>Витрачено {totalsText(data.spent, data.budget)}</CardDescription>
        <CardAction>
          <Button
            variant="subtle"
            size="xs"
            onClick={() => navigate(`/finance/expenses?month=${month}`)}
          >
            {rest > 0 ? `Усі ліміти · ще ${rest}` : 'Усі ліміти'}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 @xl:grid-cols-2 @4xl:grid-cols-3">
          {top.map((r) => (
            <div key={r.limitId} className="flex min-w-0 flex-col gap-1.5">
              <LimitTitle row={r} />
              <LimitProgress row={r} />
              <OtherCurrencies row={r} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
