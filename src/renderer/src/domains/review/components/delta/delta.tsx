import type { ReactElement } from 'react'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import type { WeekMetric } from '@shared/domain/review'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { fmtValue } from '../../model/metrics'

export function Delta({ m }: { m: WeekMetric }): ReactElement {
  const diff = m.value - m.previous
  if (diff === 0) {
    return (
      <Badge variant="soft" className="text-muted-foreground">
        <Minus /> як минулого
      </Badge>
    )
  }
  const good = m.better === 'up' ? diff > 0 : diff < 0
  const Icon = diff > 0 ? ArrowUp : ArrowDown
  // A bare «↑ 4» says nothing to a screen reader: the badge is focusable and carries the whole phrase.
  const phrase = `На ${fmtValue(m, Math.abs(diff), true)} ${diff > 0 ? 'більше' : 'менше'}, ніж минулого тижня (${fmtValue(m, m.previous, true)})`
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          tabIndex={0}
          aria-label={phrase}
          variant={good ? 'success' : 'soft'}
          className={cn(!good && 'text-muted-foreground')}
        >
          <Icon aria-hidden />
          {fmtValue(m, Math.abs(diff))}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{phrase}</TooltipContent>
    </Tooltip>
  )
}
