import type { ReactElement } from 'react'
import { Delayed } from '../delayed'
import { SkeletonLayout } from './skeleton-layouts'
import { SKELETON_DELAY, type SkeletonFilters, type SkeletonKind } from './page-skeleton-model'

/** Suspense fallback for a lazy page chunk, shaped like the page that is loading. */
export function PageSkeleton({
  kind = 'list',
  delay = SKELETON_DELAY,
  filters
}: {
  kind?: SkeletonKind
  delay?: number
  /** list / grid: the page's real filter row (route `handle.filters`), so it doesn't change shape on arrival. */
  filters?: SkeletonFilters
}): ReactElement {
  return (
    <Delayed delay={delay}>
      <div
        className="h-full min-h-0 animate-page overflow-hidden px-8 pt-7 pb-8"
        aria-busy="true"
        aria-label="Завантаження сторінки"
      >
        <SkeletonLayout kind={kind} filters={filters} />
      </div>
    </Delayed>
  )
}
