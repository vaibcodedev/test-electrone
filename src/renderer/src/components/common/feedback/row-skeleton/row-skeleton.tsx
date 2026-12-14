import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { SkeletonReveal } from '../skeleton-reveal'

/** One list row stub (title + meta line), height ≈ ListItem. On its own it comes in as a whole (SkeletonReveal). */
export function RowSkeleton({
  height = 64,
  className
}: {
  height?: number
  className?: string
}): ReactElement {
  return (
    <SkeletonReveal
      className={cn('flex flex-col justify-center gap-2 rounded-2xl bg-surface px-4', className)}
      style={{ height }}
    >
      <Skeleton className="h-3.5 w-2/5 rounded-full" />
      {height >= 52 && <Skeleton className="h-3 w-1/4 rounded-full" />}
    </SkeletonReveal>
  )
}
