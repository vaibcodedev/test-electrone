import { useState, type ReactNode, type ReactElement } from 'react'
import { Check } from 'lucide-react'
import type { GoalProgress } from '@shared/domain/freelance'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { RecordCard } from '@/components/common/record/record-card'
import { GOAL_PERIOD_LABEL } from '../../model/labels'
import {
  formatGoalValue,
  goalRemaining,
  goalStatus,
  goalTitle,
  periodRange
} from '../../model/goal-format'

/** Progress card (goals page and freelance overview): the number, a bar, «ще N · залишилось M днів», status. */
export function GoalCard({
  g,
  platformName,
  actions
}: {
  g: GoalProgress
  platformName?: string
  /** «⋯» of the goal (GoalMenu); none on the overview. */
  actions?: ReactNode
}): ReactElement {
  const [now] = useState(() => Date.now())
  const done = g.ratio >= 1
  const status = goalStatus(g, now)
  const value = (n: number): string => formatGoalValue(g.metric, n, g.currency)
  return (
    <RecordCard>
      <RecordCard.Title>{goalTitle(g)}</RecordCard.Title>
      <RecordCard.Menu>{actions}</RecordCard.Menu>
      <RecordCard.Body className="flex flex-col gap-3">
        {/* A big sum pushes «з …» whole to the next line, never splits it. */}
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-display text-stat leading-none tabular-nums">
            {value(g.current)}
          </span>
          <span className="text-body whitespace-nowrap text-muted-foreground">
            з {value(g.target)}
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
