import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The filter row of a list page, always in the same order: chips on the left (wrap if needed), then on the
 * right `trailing` — TagFilter and SearchInput (w-72). `secondary` (a ValueFilter: topic, company, task type) follows
 * the chips in their column: without chips it takes their place on the first line, not a second line under an empty
 * half. «/» finds the search in the same place on every screen. `emptyBase` — the section has no records at all (not
 * «nothing matches»): there is nothing to filter or search, so the row is not drawn and every empty page looks the same.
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
}): ReactElement | null {
  if (emptyBase) return null
  return (
    // Chips wrap in their own column (basis 12rem), the search stays right on the first line; in a narrow column
    // (a window of 960 with the AI chat) there is no room for both, so the search drops to its own line — and takes
    // all of it, edge to edge with the list (right-aligned it stood 8px in from the list's left edge). The growth
    // goes by weight: on a shared line the chips take ~all the free room (1000 : 1), alone the trailing takes it all.
    <div className={cn('flex flex-wrap items-start gap-2', className)}>
      {(chips || secondary) && (
        <div className="flex min-w-0 flex-[1000_1_12rem] flex-wrap items-center gap-2">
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
