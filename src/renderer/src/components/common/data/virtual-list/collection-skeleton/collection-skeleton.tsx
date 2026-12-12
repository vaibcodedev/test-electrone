import type { ReactElement } from 'react'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'
import { CardSkeleton } from '@/components/common/feedback/card-skeleton'
import { cn } from '@/lib/utils'
import { stubCount, type CollectionShape } from '../virtual-list-model'

/**
 * The first page of a VirtualList / VirtualGrid while it loads: rows of the list's own height and gap, or cards of
 * the grid's own column rule and row height — as many as fill the window (the box clips the rest). The lists draw
 * it themselves, and the route skeleton draws the same one, so neither changes shape when the records arrive.
 */
export function CollectionSkeleton({
  shape,
  className
}: {
  shape: CollectionShape
  className?: string
}): ReactElement {
  if ('rows' in shape) {
    const { height, gap } = shape.rows
    return (
      <div className={cn('flex flex-col', className)} style={{ gap }}>
        {Array.from({ length: stubCount(height + gap) }, (_, i) => (
          <RowSkeleton key={i} height={height} />
        ))}
      </div>
    )
  }
  const { minColumnWidth, rowHeight, gap, stacked } = shape.tiles
  return (
    <div
      className={cn('grid', className)}
      style={{
        gap,
        gridTemplateColumns: stacked
          ? 'minmax(0, 1fr)'
          : `repeat(auto-fill, minmax(min(${minColumnWidth}px, 100%), 1fr))`
      }}
    >
      {Array.from(
        {
          length: stubCount(rowHeight + gap) * (stacked ? 1 : stubCount(minColumnWidth + gap, 'x'))
        },
        (_, i) => (
          <CardSkeleton key={i} height={rowHeight} />
        )
      )}
    </div>
  )
}
