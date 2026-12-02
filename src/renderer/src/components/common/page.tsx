/**
 * Page-level building blocks. Everything here is a thin composition of shadcn components
 * (Empty, InputGroup, ToggleGroup, Progress, Field, Kbd) — no hand-made controls. The page frame lives here; the other
 * blocks have a file each and are re-exported, so every screen imports them from one place.
 */
import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export { EmptyState } from './empty-state'
export { NoResults } from './no-results'
export { SearchInput } from './search-input'
export { FilterChips } from './filter-chips'
export { FilterBar } from './filter-bar'
export { NEUTRAL_CHIP, type ChipOption } from './filter-chips-model'
export { Segmented } from './segmented'
export { SegmentBar } from './segment-bar'
export { SEGMENTS_MAX } from './segment-bar-model'
export { CharCount } from './char-count'
export { Field } from './field'
export { Kbd } from './kbd'
/** Page title block: big display type, optional subtitle and actions on the right. */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
  children
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
  children?: ReactNode
}): ReactElement {
  return (
    // shrink-0: in a short window the Page column must not squeeze the header (the filters drew over the list).
    <header
      data-slot="page-header"
      className={cn('flex shrink-0 flex-col gap-4 px-8 pt-7 pb-5', className)}
    >
      {/* min-h-10: as tall without actions (/trash) as with them, so the subtitle does not jump between pages. */}
      <div className="flex min-h-10 items-start justify-between gap-6">
        {/* tabIndex -1: a page may move focus here (after emptying the trash); never a Tab stop. */}
        <h1
          tabIndex={-1}
          className="font-display text-title max-w-[18ch] min-w-0 text-balance outline-none"
        >
          {title}
        </h1>
        {actions && <div className="flex shrink-0 items-center gap-2 pt-1">{actions}</div>}
      </div>
      {/* Under the title row, not beside the actions: four header buttons no longer squeeze it onto two
          lines. -mt-2 keeps the 8px from the title; 110ch keeps a two-clause subtitle on one line at 1440. */}
      {subtitle && (
        <div className="-mt-2 max-w-[110ch] text-pretty text-body text-muted-foreground">
          {subtitle}
        </div>
      )}
      {children}
    </header>
  )
}

/**
 * Scrollable page body inside the main panel. With an empty state as its child it becomes a flex column, so the
 * state takes the free height and is centred in it (docs/design-system.md → Пустые состояния).
 */
export function PageBody({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-y-auto px-8 pb-8 has-[>[data-slot=empty]]:flex has-[>[data-slot=empty]]:flex-col',
        className
      )}
    >
      {children}
    </div>
  )
}

export function Page({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  return <div className={cn('flex h-full min-h-0 flex-col', className)}>{children}</div>
}
