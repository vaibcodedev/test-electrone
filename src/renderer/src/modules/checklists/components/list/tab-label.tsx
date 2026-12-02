import type { ReactElement } from 'react'

export function TabLabel({ label, count }: { label: string; count?: number }): ReactElement {
  return (
    <>
      {label}
      {count !== undefined && <span className="text-muted-foreground tabular-nums">{count}</span>}
    </>
  )
}
