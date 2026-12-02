import { type ReactNode, type ReactElement } from 'react'
import { cn } from '@/lib/utils'

/**
 * One value cell (Хост, Логін, Пароль…): label on top, monospace value, its actions on the right. `full` — the whole
 * value for the tooltip of a cut one (never a secret).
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
      className={cn(
        'flex min-w-0 items-center gap-2 rounded-xl bg-card px-3 py-2',
        wide && 'sm:col-span-2'
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="text-meta text-muted-foreground">{label}</div>
        <div className="selectable truncate font-mono text-body" title={full}>
          {value}
        </div>
      </div>
      {children && <div className="flex shrink-0 items-center">{children}</div>}
    </div>
  )
}
