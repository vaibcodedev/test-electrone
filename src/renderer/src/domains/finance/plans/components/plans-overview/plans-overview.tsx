import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { cn } from '@/lib/utils'
import { ProgressLine } from '@/components/common/data/progress-line'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { monthName } from '@/lib/format/month'
import { KIND_LABEL, money, monthText, startsLater, STATUS } from '../../model/labels'
import { useForecast } from '../../hooks/use-forecast'

/** Plans shown on the overview; the rest — «Усі плани». */
const SHOWN = 4

/**
 * «Фінплани» on the overview: each plan's verdict and this month against its plan (put aside / paid of its share) —
 * only while plans exist. Counted here by the shared engine, never stored.
 */
export function PlansOverview({ className }: { className?: string }): ReactElement | null {
  const navigate = useNavigate()
  const { data: ctx, forecast: f } = useForecast()
  if (!ctx || !f || !ctx.plans.length) return null
  return (
    <Card className={cn('h-full', className)}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Фінплани
        </CardTitle>
        <CardAction>
          <Button variant="subtle" size="xs" onClick={() => navigate('/finance/plans')}>
            Усі плани
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="@container">
        <ul className="grid grid-cols-1 gap-2 @2xl:grid-cols-2">
          {ctx.plans.slice(0, SHOWN).map((p) => {
            const r = f.plans.find((x) => x.id === p.id)
            if (!r) return null
            const status = STATUS[r.status]
            const m = r.month
            return (
              <li
                key={p.id}
                className="flex min-w-0 flex-col gap-2 rounded-2xl bg-foreground/4 px-4 py-3"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <Button
                    variant="link"
                    className="min-w-0 truncate text-body font-medium no-underline hover:underline"
                    title={p.title}
                    onClick={() => navigate(`/finance/plans?open=${p.id}`)}
                  >
                    {p.title}
                  </Button>
                  <Badge variant={status.variant} className="shrink-0">
                    {status.label}
                  </Badge>
                </div>
                {m && !startsLater(p, ctx.month) ? (
                  <ProgressLine
                    continuous
                    wrapLabel
                    value={Math.min(m.done, m.plan)}
                    total={Math.max(m.plan, 1)}
                    warn={m.behind > 0 ? `бракує ${money(m.behind, r.currency)}` : undefined}
                    label={`${monthName(m.month)}: ${r.kind === 'payoff' ? 'внесено' : 'відкладено'} ${money(m.done, r.currency)} з ≈ ${money(m.plan, r.currency)}`}
                  />
                ) : (
                  <span className="text-caption text-muted-foreground">
                    {startsLater(p, ctx.month)
                      ? `Стартує з ${monthText(p.startMonth)} · до ${monthText(r.deadline)}`
                      : `${KIND_LABEL[p.kind]} · з ${monthText(r.start)} до ${monthText(r.deadline)}`}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        {ctx.plans.length > SHOWN && (
          <p className="mt-2 text-caption text-muted-foreground">
            {`Ще планів: ${ctx.plans.length - SHOWN}`}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
