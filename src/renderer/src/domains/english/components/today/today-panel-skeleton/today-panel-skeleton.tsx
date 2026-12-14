import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'

/**
 * TodayPanel while the stats load: the same row (ring, two text lines, three totals, the buttons) with stubs in the
 * same line boxes, so the add form and the filters under it stay put when the panel arrives.
 */
export function TodayPanelSkeleton(): ReactElement {
  return (
    <SkeletonReveal
      aria-hidden
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl bg-surface py-2.5 pr-2.5 pl-3"
    >
      <div className="flex min-w-0 flex-[1_1_20rem] items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-col">
          <div className="text-body font-medium">
            <Skeleton inline className="h-3.5 w-64 max-w-full rounded-full" />
          </div>
          <div className="text-caption">
            <Skeleton inline className="h-3 w-48 max-w-full rounded-full" />
          </div>
        </div>
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
        <div className="flex gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-0.5 px-1">
              <span className="font-display text-stat-sm leading-none">
                <Skeleton inline className="h-5 w-8 rounded-md" />
              </span>
              <span className="text-meta">
                <Skeleton inline className="h-2.5 w-12 rounded-full" />
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>
      </div>
    </SkeletonReveal>
  )
}
