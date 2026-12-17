import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { SEVERITY_LABEL } from '../../../model/labels'
import { SEVERITY_DOT, SEVERITY_VARIANT } from './severity-badge-model'

/**
 * Severity reads as a scale: обережно (neutral + muted dot) → серйозно (warn) → критично (destructive).
 * On the active (ink) row the tinted badge loses contrast, so it turns into an ink chip and only the
 * dot keeps the colour (like tags on an active row).
 */
export function SeverityBadge({
  severity,
  active
}: {
  severity: number
  active?: boolean
}): ReactElement {
  const variant = SEVERITY_VARIANT[severity] ?? 'soft'
  return (
    <Badge
      variant={active ? 'soft' : variant}
      className={cn('shrink-0', active && 'bg-ink-foreground/12 text-ink-foreground')}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          active && variant === 'soft' ? 'bg-ink-muted' : SEVERITY_DOT[variant]
        )}
      />
      {SEVERITY_LABEL[severity] ?? severity}
    </Badge>
  )
}
