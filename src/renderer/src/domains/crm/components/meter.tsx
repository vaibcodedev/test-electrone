import { type ReactElement } from 'react'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

/** Thin progress bar (shadcn Progress). Turns warn when over the limit; `label` names it for screen readers. */
export function Meter({
  value,
  max,
  label,
  className
}: {
  value: number
  max: number
  label: string
  className?: string
}): ReactElement {
  const ratio = max > 0 ? value / max : 0
  return (
    <Progress
      value={Math.min(100, ratio * 100)}
      aria-label={label}
      className={cn(
        'h-1.5 bg-foreground/10',
        ratio > 1
          ? '*:data-[slot=progress-indicator]:bg-warn-fill'
          : '*:data-[slot=progress-indicator]:bg-chart-1',
        className
      )}
    />
  )
}
