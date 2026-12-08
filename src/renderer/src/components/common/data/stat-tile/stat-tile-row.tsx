import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The low summary row over a list (StatTile `size="compact"`): the container its tiles measure. Narrower than 24rem (a
 * window of 960 with the AI chat) the tiles are one low line each, «label — figure», close together; wider, the grid
 * of `className` (`@sm:grid-cols-2 @3xl:grid-cols-4` — by this row's width).
 */
export function StatTileRow({
  className,
  children
}: {
  className?: string
  children: ReactNode
}): ReactElement {
  return (
    <div className="@container/stats">
      <div className={cn('grid grid-cols-1 gap-3 @max-sm/stats:gap-2', className)}>{children}</div>
    </div>
  )
}
