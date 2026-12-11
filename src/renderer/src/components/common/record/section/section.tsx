import { type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Section block on detail pages. `heading="label"` — a section among the small labels of a sheet or a record column
 * («Мітки», «Зв’язки», «Файли»): the same caption heading as `SectionLabel`, not the display one of a record page.
 * The header row is as high as its title — the action gives its height back — so title → content is the same in
 * every section whether it has an action or not (docs/design-system.md §8 «Підпис → значення», §14 `Section`).
 */
export function Section({
  title,
  hint,
  action,
  heading = 'section',
  children
}: {
  title: ReactNode
  hint?: ReactNode
  action?: ReactNode
  heading?: 'section' | 'label'
  children: ReactNode
}): ReactElement {
  const label = heading === 'label'
  return (
    <section className={cn('flex flex-col', label ? 'gap-2' : 'gap-3')}>
      <div
        data-slot={label ? 'section-label' : 'section-header'}
        className={cn(
          'flex justify-between gap-3',
          label
            ? 'flex-wrap items-center gap-y-2 [&>:not(:first-child)]:-my-1'
            : 'items-center [&>:not(:first-child)]:-my-2'
        )}
      >
        <div className="min-w-0">
          {label ? (
            <h3 className="text-caption leading-snug font-semibold break-words text-muted-foreground">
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
