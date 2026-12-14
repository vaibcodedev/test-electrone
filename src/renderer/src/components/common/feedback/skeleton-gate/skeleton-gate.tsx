import type { ReactNode } from 'react'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/**
 * A block that shows `fallback` (a SkeletonReveal stub, PageSkeleton, BodySkeleton) while it loads and its content
 * after: no skeleton for a quick load, and a skeleton once seen stays its minimum (useDelayedSkeleton). `children` as
 * a function — content that reads the data only renders once it is there.
 */
export function SkeletonGate({
  loading,
  fallback,
  children
}: {
  loading: boolean
  fallback: ReactNode
  children: ReactNode | (() => ReactNode)
}): ReactNode {
  const skeleton = useDelayedSkeleton(loading)
  if (skeleton) return fallback
  return typeof children === 'function' ? children() : children
}
