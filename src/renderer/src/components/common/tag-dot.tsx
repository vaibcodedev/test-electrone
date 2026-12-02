import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'

/** A tag's colour. An outline like the legend dots (DS §11): a lime dot on a light chip was all but invisible. */
export function TagDot({
  color,
  className
}: {
  color: string | null
  className?: string
}): ReactElement {
  return (
    <span
      aria-hidden
      className={cn(
        'size-1.5 shrink-0 rounded-full ring-1 ring-foreground/20 in-data-active:ring-ink-foreground/25',
        className
      )}
      style={{ background: color ?? 'var(--muted-foreground)' }}
    />
  )
}
