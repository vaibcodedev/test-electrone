import type { ReactElement, ReactNode } from 'react'

/** Section title used in asides and editors («Мітки», «Зв’язки», «Файли»), with an optional action on the right. */
export function SectionLabel({
  children,
  action
}: {
  children: ReactNode
  action?: ReactNode
}): ReactElement {
  return (
    // A narrow column: the action wraps under the title instead of squeezing it past its own words.
    <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <h3 className="min-w-0 text-caption font-semibold break-words text-muted-foreground">
        {children}
      </h3>
      {action}
    </div>
  )
}
