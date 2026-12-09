import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { TableCell, TableRow } from '@/components/ui/table'

/**
 * The rows of a windowed list that are not rendered, as one empty element of their height. In a table — a row with one
 * cell per column (`columns`: each column's own visibility classes: a `colSpan` over columns hidden at the card's width
 * would add columns to the table); without `columns` — a plain block, for a column of cards.
 */
export function WindowSpacer({
  height,
  columns
}: {
  height: number
  /** The classes that show or hide each column (`'hidden @lg:table-cell'`, or '' for a column always there). */
  columns?: readonly string[]
}): ReactElement | null {
  if (height <= 0) return null
  if (!columns) return <div aria-hidden="true" style={{ height }} />
  return (
    <TableRow aria-hidden="true" className="border-0 hover:bg-transparent" style={{ height }}>
      {columns.map((hide, i) => (
        <TableCell key={i} className={cn('p-0', hide)} />
      ))}
    </TableRow>
  )
}
