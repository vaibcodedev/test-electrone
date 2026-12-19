/** Page frame: header, scrollable body and the column around them. */
import { memo, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { PageFrameContext, usePageFill } from './page-frame'
import { usePageFit } from './use-page-fit'
import { usePageStick } from './use-page-stick'

/**
 * Page title block: big display type, optional subtitle and actions on the right. While the page scrolls as one, its
 * filter row (FilterBar among the children) stays on top and the rest scrolls away (usePageStick); a hairline under
 * the header shows only while rows go under it (globals.css «page-header-edge»).
 */
export const PageHeader = memo(function PageHeader({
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
  const { ref, top } = usePageStick()
  const sticky = top !== null
  return (
    // shrink-0: in a short window the Page column must not squeeze the header (the filters drew over the list).
    // Stuck: the panel's own paper under it (rows go under the strip, not through it); z-20 over the rows' own
    // raised controls, under a record laid over the page (MasterDetail, z-30).
    <header
      ref={ref}
      data-slot="page-header"
      data-sticky={sticky || undefined}
      style={sticky ? { top } : undefined}
      className={cn(
        'relative flex shrink-0 flex-col gap-4 px-8 pt-7 pb-5',
        sticky && 'sticky z-20 bg-card',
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
      <span aria-hidden data-slot="page-header-edge" />
    </header>
  )
})

/**
 * Scrollable page body inside the main panel. With an empty state as its child it becomes a flex column, so the
 * state takes the free height and is centred in it (docs/design-system.md → Пустые состояния). It is the page's
 * free-height region: when the header leaves it too little, the whole page scrolls instead (Page).
 */
export function PageBody({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  const { ref } = usePageFill()
  return (
    // The right edge of the content is the header's (32px from the panel) either way: scrolling itself, the body keeps
    // its scrollbar lane (8px, globals.css) inside that 32px (pr-6); holding a list or panels that scroll themselves
    // (the same :has as the gutter rule in globals.css), it has no lane and the list hangs its own in the padding.
    <div
      ref={ref}
      data-slot="page-body"
      className={cn(
        'min-h-0 flex-1 overflow-y-auto pr-6 pb-8 pl-8 has-[>[data-slot=empty]]:flex has-[>[data-slot=empty]]:flex-col has-[>[data-slot=resizable-panel-group]]:pr-8 has-[>[class*=overflow-y-auto]]:pr-8',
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
  const [frame, scrollerRef] = usePageFit()
  // relative: on a narrow page MasterDetail lays the open record over the whole page, header included. It stays on
  // this outer box, not on the scroll area: the record covers what is on screen and doesn't scroll away with the list.
  // @container/page: a page's own layout follows its width (`@2xl/page:`), not the window's — next to the AI chat a
  // 960 window leaves the page ~360px (docs/design-system.md «Сітка огляду»).
  // The scroll area: a column whose list region (PageBody, VirtualList…) takes the free height and scrolls itself.
  // When the header and that region don't fit the height together (960×640, the AI chat open), the area turns into
  // a plain block that scrolls as one: everything takes its natural height and the lists follow this scroll
  // (usePageFill) — one scroll, never a list squeezed to nothing or a scroll inside a scroll.
  return (
    <div
      data-slot="page"
      className={cn('@container/page relative flex h-full min-h-0 flex-col', className)}
    >
      <div
        ref={scrollerRef}
        data-page-scroller=""
        data-page-whole={frame.whole || undefined}
        // The header's strip stuck on top: a field focused by Tab stops under it (WCAG 2.4.11), not behind it.
        style={frame.stick ? { scrollPaddingTop: frame.stick } : undefined}
        className={cn(
          'flex min-h-0 flex-1 flex-col',
          frame.whole && 'block overflow-x-hidden overflow-y-auto'
        )}
      >
        <PageFrameContext.Provider value={frame}>{children}</PageFrameContext.Provider>
      </div>
    </div>
  )
}
