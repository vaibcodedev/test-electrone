import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { PAGE_GRID } from './page-grid-model'

/**
 * The overview grid of a page: 12 columns measured on the grid itself (container `page-grid`). Its tiles take
 * their classes from `gridRow` / `gridTile`; nested grids inside a tile may follow the same steps with
 * `@xl/page-grid:` and `@4xl/page-grid:`.
 */
export function PageGrid({
  className,
  children
}: {
  className?: string
  children: ReactNode
}): ReactElement {
  return <div className={cn(PAGE_GRID, className)}>{children}</div>
}
