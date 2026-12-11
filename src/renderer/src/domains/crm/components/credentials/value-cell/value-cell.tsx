import { type ReactNode, type ReactElement } from 'react'
import { cn } from '@/lib/utils'

/**
 * One row of an access's fields (`<dl>` of CredentialBody): the label, the monospace value, its actions at the right
 * edge — a table, not a tile per field. In a narrow card (the list `@container/fields` under 24rem) the label goes
 * above the value. `full` — the whole value for the tooltip of a cut one (never a secret); `wide` — a revealed
 * multi-line secret wraps instead of being cut.
 */
export function ValueCell({
  label,
  value,
  full,
  wide,
  children
}: {
  label: string
  value: ReactNode
  full?: string
  wide?: boolean
  children?: ReactNode
}): ReactElement {
  return (
    <div
      data-credential-field={label}
      className={cn(
        'grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-3 py-1.5 transition-colors duration-150 ease-soft hover:bg-foreground/4',
        '@sm/fields:grid-cols-[8rem_minmax(0,1fr)_auto]',
        wide && 'items-start'
      )}
    >
      <dt className="col-span-full truncate text-caption text-muted-foreground @sm/fields:col-span-1">
        {label}
      </dt>
      <dd
        className={cn(
          'selectable min-w-0 font-mono text-caption text-foreground',
          wide ? 'whitespace-pre-wrap break-all' : 'truncate'
        )}
        title={full}
      >
        {value}
      </dd>
      {children && <dd className="-mr-1 flex shrink-0 items-center gap-1">{children}</dd>}
    </div>
  )
}
