import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { SkeletonReveal } from '../skeleton-reveal'

/** One card stub for grids (image/code area + title + meta). On its own it comes in as a whole (SkeletonReveal). */
export function CardSkeleton({
  height = 220,
  className
}: {
  height?: number
  className?: string
}): ReactElement {
  return (
    <SkeletonReveal
      className={cn('flex flex-col gap-3 rounded-3xl bg-surface p-3', className)}
      style={{ height }}
    >
      <Skeleton className="min-h-0 w-full flex-1 rounded-2xl" />
      <Skeleton className="h-3.5 w-3/5 rounded-full" />
      <Skeleton className="h-3 w-2/5 rounded-full" />
    </SkeletonReveal>
  )
}
