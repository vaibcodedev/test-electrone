import type { ReactElement } from 'react'
import { Delayed } from '../delayed'
import { SkeletonLayout } from './skeleton-layouts'
import { useRouteShape } from './route-shape'
import { useHandoffDelay } from './skeleton-handoff'
import { cn } from '@/lib/utils'
import { SKELETON_DELAY, type SkeletonKind, type SkeletonShape } from './page-skeleton-model'

/**
 * A page while it loads, shaped like the page: the Suspense fallback of a lazy page chunk and a page's own skeleton
 * while its main query loads. Both take the route's shape (`handle`, RouteShapeContext) unless given one, so the
 * page goes from one to the other and then to its content without a jump.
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
  // Taking over from the route skeleton: at once and without the entrance, as if it simply stayed.
  const wait = useHandoffDelay(delay)
  return (
    <Delayed delay={wait}>
      {/* The page's own column (Page): the header stub is a real PageHeader, the body takes the rest. */}
      <div
        className={cn(
          'flex h-full min-h-0 flex-col overflow-hidden',
          wait === delay && 'animate-page'
        )}
        aria-busy="true"
        aria-label="Завантаження сторінки"
      >
        <SkeletonLayout kind={kind} shape={shape ?? routeShape} />
      </div>
    </Delayed>
  )
}
