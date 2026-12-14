import type { ReactElement } from 'react'
import { SKELETON_DELAY } from '@/lib/motion/skeleton-timing'
import { SkeletonReveal } from '../../skeleton-reveal'
import { SkeletonLayout } from '../skeleton-layouts'
import { useRouteShape } from '../route-shape'
import type { SkeletonKind } from '../page-skeleton-model'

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
  return (
    <SkeletonReveal delay={delay} className={className} aria-busy="true" aria-label="Завантаження">
      <SkeletonLayout kind={kind} shape={shape} header={false} />
    </SkeletonReveal>
  )
}
