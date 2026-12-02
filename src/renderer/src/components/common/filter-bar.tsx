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
      {/* The row itself does not wrap: chips wrap in their own column, the search stays right on the first line. */}
      <div className="flex items-start gap-2">
        {chips && (
          <div className="flex min-w-0 flex-1 basis-0 flex-wrap items-center gap-2">{chips}</div>
        )}
        {trailing && (
          <div className="ml-auto flex min-w-0 shrink items-center gap-2">{trailing}</div>
        )}
      </div>
      {secondary}
    </div>
  )
}
