import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Delayed } from '../../delayed'
import { SkeletonLayout } from '../skeleton-layouts'
import { useRouteShape } from '../route-shape'
import { useHandoffDelay } from '../skeleton-handoff'
import { SKELETON_DELAY, type SkeletonKind } from '../page-skeleton-model'

/**
 * The body of a page whose PageHeader is already drawn (/dev): the same layouts without the title stub and
 * without the page padding — it goes inside PageBody.
 */
export function BodySkeleton({
  kind = 'list',
  delay = SKELETON_DELAY,
  className
}: {
  kind?: SkeletonKind
  delay?: number
  className?: string
}): ReactElement {
  const shape = useRouteShape()
  const wait = useHandoffDelay(delay)
  return (
    <Delayed delay={wait}>
      <div
        className={cn(wait === delay && 'animate-page', className)}
        aria-busy="true"
        aria-label="Завантаження"
      >
        <SkeletonLayout kind={kind} shape={shape} header={false} />
      </div>
    </Delayed>
  )
}
