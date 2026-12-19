import { memo, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { FilterRowContext } from './filter-bar-context'

/** Hidden over an empty base, the place kept: the row is on screen while the list loads (no jump after it). */
const UNSEEN = { 'aria-hidden': true, inert: true } as const

/**
 * The toolbar of a list page — one row under the title, always in the same order (docs/design-system.md → «Панель
 * сторінки»): `add` — the quick-add field (QuickAdd / QuickCreate) on the left, then the chips and `secondary` (a
 * ValueFilter: topic, company, task type), then `trailing` on the right — «Обране», TagFilter and SearchInput. Every
 * control in it is one height (h-9, FilterRowContext). `N` finds the field and «/» the search in the same places on
 * every screen; in a PageHeader the row stays on top while the page scrolls as one. `emptyBase` — the section has no
 * records at all (not «nothing matches»): there is nothing to filter or search, so only the field stays; the rest
 * keeps its place unseen (inert): it is on screen while the list loads, and taking it away after the load pulled the
 * page up under the cursor.
 */
export const FilterBar = memo(function FilterBar({
  tabs,
  add,
  chips,
  trailing,
  secondary,
  className,
  emptyBase
}: {
  emptyBase?: boolean
  /**
   * The section's own tabs (Segmented «Шаблони / Запуски»): before the field, so switching to a tab without one
   * doesn't move them under the cursor. Stay over an empty base.
   */
  tabs?: ReactNode
  /** The quick-add field: first (after `tabs`), on the left. */
  add?: ReactNode
  chips?: ReactNode
  trailing?: ReactNode
  secondary?: ReactNode
  className?: string
}): ReactElement {
  const filters = !!(chips || secondary)
  // With a field the empty base hides the filters only; without one — the whole row.
  const unseen = emptyBase ? UNSEEN : undefined
  return (
    <FilterRowContext.Provider value>
      {/* data-slot: the row the PageHeader keeps on top while the page scrolls as one (usePageStick). */}
      <div
        data-slot="filter-bar"
        className={cn(
          'flex flex-wrap items-start gap-2',
          !add && emptyBase && 'invisible',
          className
        )}
        {...(add ? undefined : unseen)}
      >
        {(tabs || add || filters) && (
          // The lead column — the field, then the chips — and the trailing on the right of the first line. The
          // column's growth goes by weight: on a shared line it takes ~all the free room (1000 : 1), alone on its line
          // the trailing takes all of it (the search edge to edge with the list, a window of 960 with the AI chat).
          // The trailing drops to its own line only when the column can't keep its basis beside it: 20rem with the
          // field; without it the chips' own width, at most 24rem — rather than many chips squeezed into a narrow
          // column of five rows. Longhands: Chromium drops the whole `flex` shorthand when its basis is calc-size().
          <div
            className={cn(
              'flex min-w-0 grow-[1000] flex-wrap items-center gap-2',
              add ? 'basis-80' : 'basis-[calc-size(max-content,min(size,24rem))]'
            )}
          >
            {tabs}
            {add && (
              // From 15rem (its placeholder whole) up to max-w-xl (QuickAdd's own limit). The chips follow on the
              // same line while they fit there whole, otherwise they go under the field as one group: the search
              // stays on the first line, right.
              <div data-slot="filter-bar-add" className="min-w-0 grow basis-60 max-w-xl">
                {add}
              </div>
            )}
            {filters && (
              <div
                className={cn(
                  add ? 'flex min-w-0 flex-wrap items-center gap-2' : 'contents',
                  add && emptyBase && 'invisible'
                )}
                {...(add ? unseen : undefined)}
              >
                {chips}
                {secondary}
              </div>
            )}
          </div>
        )}
        {trailing && (
          <div
            className={cn(
              'ml-auto flex min-w-0 shrink flex-wrap items-center justify-end gap-2',
              (filters || add) && 'grow *:data-[slot=input-group]:grow',
              add && emptyBase && 'invisible'
            )}
            {...(add ? unseen : undefined)}
          >
            {trailing}
          </div>
        )}
      </div>
    </FilterRowContext.Provider>
  )
})
