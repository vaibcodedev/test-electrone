import type { ReactElement } from 'react'
import { SKELETON_DELAY } from '@/lib/motion/skeleton-timing'
import { SkeletonReveal } from '../skeleton-reveal'
import { SkeletonLayout } from './skeleton-layouts'
import { useRouteShape } from './route-shape'
import type { SkeletonKind, SkeletonShape } from './page-skeleton-model'

/**
 * A page while it loads, shaped like the page: the Suspense fallback of a lazy page chunk and a page's own skeleton
 * while its main query loads. Both take the route's shape (`handle`, RouteShapeContext) unless given one, so the
 * page goes from one to the other and then to its content without a jump. Unseen for `delay`, then it fades in;
 * the page's own one takes over from the route's at once (the same run, SkeletonReveal).
 */
export function PageSkeleton({
  kind = 'list',
  delay = SKELETON_DELAY,
  shape
}: {
  kind?: SkeletonKind
  delay?: number
  /** The page's header, filter row and body (route `handle`); the current route's by default. */
  shape?: SkeletonShape
}): ReactElement {
  const routeShape = useRouteShape()
  return (
    // The page's own column (Page): the header stub is a real PageHeader, the body takes the rest.
    <SkeletonReveal
      delay={delay}
      className="flex h-full min-h-0 flex-col overflow-hidden"
      aria-busy="true"
      aria-label="Завантаження сторінки"
    >
      <SkeletonLayout kind={kind} shape={shape ?? routeShape} />
    </SkeletonReveal>
  )
}
