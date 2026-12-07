/** Page frame: header, scrollable body and the column around them. */
import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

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
    // A narrow page (960 with the AI chat) stacks the header's tiles and filters into a column taller than the
    // window, and the list under it got no height at all: there the header stops at 55% of the page and scrolls.
    // *:shrink-0: inside the capped header its rows keep their height and scroll, instead of squeezing over each other.
    <header
      data-slot="page-header"
      className={cn(
        'flex shrink-0 flex-col gap-4 px-8 pt-7 pb-5 *:shrink-0 @max-2xl/page:max-h-[55%] @max-2xl/page:overflow-y-auto @max-2xl/page:scrollbar-gutter-auto',
        className
      )}
    >
      {/* min-h-10: as tall without actions (/trash) as with them, so the subtitle does not jump between pages. */}
      <div className="flex min-h-10 flex-wrap items-start justify-between gap-x-6 gap-y-3">
        {/* tabIndex -1: a page may move focus here (after emptying the trash); never a Tab stop. */}
        <h1
          tabIndex={-1}
          className="font-display text-title max-w-[18ch] min-w-0 text-balance outline-none"
        >
          {title}
        </h1>
        {actions && (
          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 pt-1">
            {actions}
          </div>
        )}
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
  // relative: on a narrow page MasterDetail lays the open record over the whole page, header included.
  // @container/page: a page's own layout follows its width (`@2xl/page:`), not the window's — next to the AI chat a
  // 960 window leaves the page ~360px (docs/design-system.md «Сітка огляду»).
  return (
    <div
      data-slot="page"
      className={cn('@container/page relative flex h-full min-h-0 flex-col', className)}
    >
      {children}
    </div>
  )
}
