import { createContext, useContext } from 'react'
import { useBaseEmpty } from '@/api/query'
import type { SkeletonShape } from './page-skeleton-model'

/**
 * The shape the current route promises (its `handle`), given by the shell around the page: the route skeleton and
 * a page's own PageSkeleton read the same one, so the two never differ.
 */
export const RouteShapeContext = createContext<SkeletonShape | undefined>(undefined)

export function useRouteShape(): SkeletonShape | undefined {
  return useContext(RouteShapeContext)
}

/** The current route's collections (`handle.base`) are known to be empty: its page opens on its empty state. */
export function useRouteBaseEmpty(): boolean {
  return useBaseEmpty(useRouteShape()?.base)
}
