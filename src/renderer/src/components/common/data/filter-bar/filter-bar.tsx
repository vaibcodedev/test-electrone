import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The filter row of a list page, always in the same order: chips on the left (wrap if needed), then on the
 * right `trailing` — TagFilter and SearchInput (w-72). `secondary` (a ValueFilter: topic, company, task type) follows
 * the chips in their column: without chips it takes their place on the first line, not a second line under an empty
 * half. «/» finds the search in the same place on every screen; in a PageHeader the row stays on top while the page
 * scrolls as one. `emptyBase` — the section has no records at all (not «nothing matches»): there is nothing to filter
 * or search, so the row is not shown and every empty page looks the same — but it keeps its place (invisible, inert):
 * the row is on screen while the list loads, and taking it away after the load pulled the page up under the cursor.
 */
export function FilterBar({
  chips,
  trailing,
  secondary,
  className,
  emptyBase
}: {
  emptyBase?: boolean
  chips?: ReactNode
  trailing?: ReactNode
  secondary?: ReactNode
  className?: string
}): ReactElement {
  return (
    // Chips wrap in their own column, the search stays right on the first line. The column asks for the chips' own
    // width, at most 24rem: when that doesn't fit beside the search (a window of 960), the search drops to its own
    // line — and takes all of it, edge to edge with the list (right-aligned it stood 8px in from the list's left
    // edge) — instead of squeezing many chips into a narrow column of five rows. A few chips stay beside it. The
    // growth goes by weight: on a shared line the chips take ~all the free room (1000 : 1), alone the trailing all.
    // Longhands: Chromium drops the whole `flex` shorthand when its basis is calc-size().
    // data-slot: the row the PageHeader keeps on top while the page scrolls as one (usePageStick).
    <div
      data-slot="filter-bar"
      className={cn('flex flex-wrap items-start gap-2', emptyBase && 'invisible', className)}
      aria-hidden={emptyBase || undefined}
      inert={emptyBase || undefined}
    >
      {(chips || secondary) && (
        <div className="flex min-w-0 grow-[1000] basis-[calc-size(max-content,min(size,24rem))] flex-wrap items-center gap-2">
          {chips}
          {secondary}
        </div>
      )}
      {trailing && (
        <div
          className={cn(
            'ml-auto flex min-w-0 shrink flex-wrap items-center justify-end gap-2',
            (chips || secondary) && 'grow *:data-[slot=input-group]:grow'
          )}
        >
          {trailing}
        </div>
      )}
    </div>
  )
}
