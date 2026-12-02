import { type ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

export function RowsSkeleton(): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <Skeleton className="h-12 rounded-2xl" />
      <Skeleton className="h-12 rounded-2xl" />
    </div>
  )
}
