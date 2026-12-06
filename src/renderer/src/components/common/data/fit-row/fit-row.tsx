import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * One line of badges and tags: what doesn't fit is hidden whole (it wraps to a second line that is clipped away),
 * never cut mid-letter. Shortenable items take `FIT_SHRINK`. The empty first item lets even the first badge leave
 * when the row is narrower than it.
 */
export function FitRow({
  className,
  children
}: {
  className?: string
  children: ReactNode
}): ReactElement {
  return (
    <span
      data-slot="fit-row"
      className={cn(
        'flex h-6 min-w-0 flex-wrap content-start items-center gap-x-1.5 overflow-hidden',
        className
      )}
    >
      <span aria-hidden className="-mr-1.5 h-6 w-0" />
      {children}
    </span>
  )
}
