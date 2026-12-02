import { type ReactElement } from 'react'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'

/** Two row-shaped placeholders: an empty-list phrase appears only after the data has loaded. */
export function RowsSkeleton(): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <RowSkeleton height={40} className="bg-card" />
      <RowSkeleton height={40} className="bg-card" />
    </div>
  )
}
