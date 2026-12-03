import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The filter row of a list page, always in the same order: chips on the left (wrap if needed), then on the
 * right `trailing` — TagFilter and SearchInput (w-72); `secondary` goes on a second line. «/» finds the
 * search in the same place on every screen. `emptyBase` — the section has no records at all (not «nothing
 * matches»): there is nothing to filter or search, so the row is not drawn and every empty page looks the same.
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
    <div className={cn('flex flex-col gap-2', className)}>
      {/* Chips wrap in their own column (basis 12rem), the search stays right on the first line; in a narrow
          column (a window of 960 with the AI chat) there is no room for both, so the search drops to its own line. */}
      <div className="flex flex-wrap items-start gap-2">
        {chips && (
          <div className="flex min-w-0 flex-[1_1_12rem] flex-wrap items-center gap-2">{chips}</div>
        )}
        {trailing && (
          <div className="ml-auto flex min-w-0 shrink flex-wrap items-center justify-end gap-2">
            {trailing}
          </div>
        )}
      </div>
      {secondary}
    </div>
  )
}
