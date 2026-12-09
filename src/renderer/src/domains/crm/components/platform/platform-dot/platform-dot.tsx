import type { ReactElement } from 'react'

/** A platform's colour dot before its name; grey for a platform without a colour (or a deleted one). */
export function PlatformDot({ color }: { color: string | null }): ReactElement {
  return (
    <span
      className="size-1.5 shrink-0 rounded-full"
      style={{ background: color ?? 'var(--muted-foreground)' }}
    />
  )
}
