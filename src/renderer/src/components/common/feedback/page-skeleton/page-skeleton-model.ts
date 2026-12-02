/**
 * Page skeletons that repeat the real layout of each page type (docs/design-system.md → Загрузка и скелетоны).
 * The route declares its kind via `handle: { skeleton }` in its domain manifest (domains/<d>/index.ts);
 * app-shell picks it for the Suspense fallback. Nothing is shown for the first 150 ms: local chunks usually arrive faster, and a skeleton that
 * flashes for one frame looks worse than none.
 */
export type SkeletonKind =
  'list' | 'grid' | 'board' | 'calendar' | 'dashboard' | 'overview' | 'form' | 'detail' | 'focus'

export const SKELETON_KINDS: readonly SkeletonKind[] = [
  'list',
  'grid',
  'board',
  'calendar',
  'dashboard',
  'overview',
  'form',
  'detail',
  'focus'
]

/** What the filter row of a list page holds: `chips` stubs (0 — only the search) and TagFilter. */
export interface SkeletonFilters {
  chips?: number
  tags?: boolean
}

/** `header: false` — BodySkeleton: the page has already drawn its PageHeader, only the body is loading. */
export type SkeletonLayoutProps = { filters?: SkeletonFilters; header?: boolean }

/** How long a skeleton waits before it shows (no one-frame flash of a chunk that arrives at once). */
export const SKELETON_DELAY = 150
