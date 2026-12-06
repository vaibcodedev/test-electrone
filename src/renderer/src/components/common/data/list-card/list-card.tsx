import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * A card with a short list (dashboard, «Знання», «Підсумки тижня»): readable title, an optional action on the right.
 * As tall as its list (`h-fit`): a one-row list next to a long one no longer stretches into an empty card
 * (docs/design-system.md → «Сітка огляду»); a card whose content takes the row's height (a chart) passes `h-auto`.
 * Narrower than 18rem the action goes under the title instead of squeezing it (container `list-card`).
 */
export function ListCard({
  title,
  action,
  children,
  className,
  contentClassName
}: {
  title: string
  /** Usually a `subtle size="xs"` transition to the section. */
  action?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
}): ReactElement {
  return (
    <Card className={cn('@container/list-card h-fit', className)}>
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 @2xs/list-card:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <CardTitle>{title}</CardTitle>
        {action && (
          <CardAction className="col-start-auto row-start-auto justify-self-start @2xs/list-card:col-start-2 @2xs/list-card:row-start-1 @2xs/list-card:justify-self-end">
            {action}
          </CardAction>
        )}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  )
}
