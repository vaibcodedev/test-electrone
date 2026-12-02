import type { ReactElement, ReactNode } from 'react'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** A card with a short list (dashboard, «Знання»): readable title, an optional action on the right. */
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
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  )
}
