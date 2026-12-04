import type { ReactElement } from 'react'
import { Flame } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { IMPACT_LABEL } from '../../model/labels'

/**
 * An idea's importance in its tile and its row: one flame per level, the word in the tooltip and for screen readers.
 * Nothing for an unrated idea; an out-of-range value from an old import stops at the top level.
 */
export function ImpactFlames({
  impact,
  className
}: {
  impact: number
  className?: string
}): ReactElement | null {
  const level = Math.min(impact, IMPACT_LABEL.length - 1)
  if (level <= 0) return null
  const label = IMPACT_LABEL[level]
  return (
    <Badge variant="soft" title={label} className={cn('shrink-0 gap-0 px-1.5', className)}>
      {Array.from({ length: level }, (_, i) => (
        <Flame key={i} aria-hidden />
      ))}
      <span className="sr-only">{label}</span>
    </Badge>
  )
}
