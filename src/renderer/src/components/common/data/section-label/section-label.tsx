import type { ReactElement, ReactNode } from 'react'

/**
 * Section title used in asides and editors («Мітки», «Зв’язки», «Файли»), with an optional action on the right.
 * Put the content 8px under it (`gap-2`): the row is as high as the title, so title → content reads like a field's
 * label → value (docs/design-system.md §8 «Підпис → значення»).
 */
export function SectionLabel({
  children,
  action
}: {
  children: ReactNode
  action?: ReactNode
}): ReactElement {
  return (
    // A narrow column: the action wraps under the title instead of squeezing it past its own words. The action
    // (an h-6 button) gives 8px back above and below, so it doesn't make the row taller than the title.
    <div
      data-slot="section-label"
      className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 [&>:not(h3)]:-my-1"
    >
      <h3 className="min-w-0 text-caption leading-snug font-semibold break-words text-muted-foreground">
        {children}
      </h3>
      {action}
    </div>
  )
}
