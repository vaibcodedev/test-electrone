import { type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Section block on detail pages. `heading="label"` — a section among the small labels of a sheet or a record column
 * («Мітки», «Зв’язки», «Файли»): the same caption heading as `SectionLabel`, not the display one of a record page.
 */
export function Section({
  title,
  hint,
  action,
  heading = 'section',
  children
}: {
  title: string
  hint?: ReactNode
  action?: ReactNode
  heading?: 'section' | 'label'
  children: ReactNode
}): ReactElement {
  const label = heading === 'label'
  return (
    <section className={cn('flex flex-col', label ? 'gap-2' : 'gap-3')}>
      <div
        className={cn(
          'flex justify-between gap-3',
          label ? 'min-h-6 flex-wrap items-center gap-y-1' : 'items-center'
        )}
      >
        <div className="min-w-0">
          {label ? (
            <h3 className="text-caption font-semibold break-words text-muted-foreground">
              {title}
            </h3>
          ) : (
            <h2 className="font-display text-heading">{title}</h2>
          )}
          {hint && <p className="mt-0.5 text-caption text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
