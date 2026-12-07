import { useState, type ReactElement } from 'react'
import { Check } from 'lucide-react'
import type { GoalProgress } from '@shared/domain/freelance'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { RecordCard } from '@/components/common/record/record-card'
import { MoneyValue } from '@/components/common/data/money-value'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { GOAL_PERIOD_LABEL } from '../../../model/labels'
import {
  formatGoalValue,
  goalRemaining,
  goalStatus,
  goalTitle,
  periodRange
} from '../../../model/goal-format'

/** Progress card (goals page and freelance overview): the number, a bar, «ще N · залишилось M днів», status. */
export function GoalCard({
  g,
  platformName,
  menu,
  to
}: {
  g: GoalProgress
  platformName?: string
  /** The goal's menu (goalMenu): right click and «⋯». */
  menu?: RecordMenuBinding
  /** Where the name leads (the overview → «Цілі»); none on «Цілі» itself. */
  to?: string
}): ReactElement {
  const [now] = useState(() => Date.now())
  const done = g.ratio >= 1
  const status = goalStatus(g, now)
  const value = (n: number): string => formatGoalValue(g.metric, n, g.currency)
  return (
    <RecordCard menu={menu}>
      <RecordCard.Title to={to}>{goalTitle(g)}</RecordCard.Title>
      <RecordCard.Menu />
      <RecordCard.Body className="flex flex-col gap-3">
        {/* A big sum pushes «з …» whole to the next line, never splits it. */}
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
          {/* Money is shortened like on stat tiles («100 млн USD», the exact sum in the tooltip): the full
              «100 000 269,00 USD» ran out of the card. */}
          <span className="max-w-full min-w-0 font-display text-stat leading-none tabular-nums">
            {g.metric === 'net_income' ? (
              <MoneyValue amount={g.current} currency={g.currency ?? 'USD'} />
            ) : (
              value(g.current)
            )}
          </span>
          <span className="max-w-full min-w-0 text-body whitespace-nowrap text-muted-foreground">
            з{' '}
            {g.metric === 'net_income' ? (
              <MoneyValue amount={g.target} currency={g.currency ?? 'USD'} />
            ) : (
              value(g.target)
            )}
          </span>
        </p>
        <Progress
          value={Math.min(100, g.ratio * 100)}
          aria-label="Прогрес цілі"
          className={cn(done && '*:data-[slot=progress-indicator]:bg-success-fill')}
        />
        {/* Done: the number and the badge already say it; only an overshoot is worth a line. */}
        {done ? (
          g.current > g.target && (
            <p className="text-caption text-success">
              Перевиконано на {value(g.current - g.target)}
            </p>
          )
        ) : (
          <p className="text-caption text-muted-foreground">{goalRemaining(g, now)}</p>
        )}
      </RecordCard.Body>
      <RecordCard.Badges>
        <Badge variant={status.variant}>
          {done && <Check />}
          {status.label}
        </Badge>
        {platformName && <Badge variant="soft">{platformName}</Badge>}
      </RecordCard.Badges>
      <RecordCard.Meta>
        {GOAL_PERIOD_LABEL[g.period]}: {periodRange(g.periodStart, g.periodEnd)}
      </RecordCard.Meta>
    </RecordCard>
  )
}
