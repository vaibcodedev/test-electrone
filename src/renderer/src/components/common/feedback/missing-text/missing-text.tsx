import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * What a record says in place of a description or text it does not have («Опису ще немає»): the same words on the
 * grid tile and on the list row (docs/design-system.md → §10 «Запис без тексту»). Italic in the muted token — a
 * real description is muted too, so the slant is what tells a placeholder from a value; opacity would drop it below
 * 4.5:1. Inside a card the tokens follow its surface; a list row (`ListItem`) does not remap them, so there an
 * open (ink) row passes `onInk`.
 */
export function MissingText({
  children,
  onInk,
  className
}: {
  children: ReactNode
  onInk?: boolean
  className?: string
}): ReactElement {
  return (
    <span
      data-slot="missing-text"
      className={cn('italic', onInk ? 'text-ink-muted' : 'text-muted-foreground', className)}
    >
      {children}
    </span>
  )
}
