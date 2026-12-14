import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { ListError } from './list-error'
import { LANE_HANG } from './virtual-list-model'

/** The box a VirtualList or VirtualGrid scrolls its rows in. */
export function listBoxClass(ownScroll: boolean | undefined, className?: string): string {
  // overflow-x-hidden: overflow-y:auto alone turns x into auto too, and a too-wide row gave a horizontal bar.
  return cn('min-h-0 flex-1 overflow-x-hidden overflow-y-auto', !ownScroll && LANE_HANG, className)
}

/**
 * What a VirtualList or VirtualGrid shows instead of its rows, or null while it has rows: the first page's skeleton
 * (SkeletonReveal: unseen for a moment, no blink — the list gates it with useDelayedSkeleton), else, with nothing more to load, the failed request or the empty state.
 * A plain function, not a component: the box stays the same `div` as the list's own, so React keeps it (and the
 * scroll and page-fill refs on it) when the rows arrive.
 */
export function renderListFallback({
  box,
  ownScroll,
  className,
  loading,
  count,
  hasMore,
  error,
  onRetry,
  empty,
  skeleton
}: {
  box: (el: HTMLDivElement | null) => void
  ownScroll?: boolean
  className?: string
  loading?: boolean
  /** Loaded items. */
  count: number
  hasMore?: boolean
  error?: boolean
  onRetry?: () => void
  empty?: ReactNode
  /** Placeholders of the real size, drawn only while the first page loads. */
  skeleton: () => ReactNode
}): ReactElement | null {
  // scrollbar-gutter: the skeleton keeps the 8px the list keeps for its scrollbar, so the right edge doesn't jump.
  if (loading && !count)
    return (
      <div
        ref={box}
        className={cn(
          'min-h-0 flex-1 overflow-hidden scrollbar-gutter-stable',
          !ownScroll && LANE_HANG,
          className
        )}
        aria-busy="true"
      >
        <SkeletonReveal>{skeleton()}</SkeletonReveal>
      </div>
    )
  if (!count && !hasMore)
    return (
      // A flex column, so the empty state takes the free height and sits in the middle of it.
      <div
        ref={box}
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-y-auto',
          !ownScroll && LANE_HANG,
          className
        )}
      >
        {error ? <ListError onRetry={onRetry} /> : empty}
      </div>
    )
  return null
}
