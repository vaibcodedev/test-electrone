import type { ReactElement } from 'react'
import type { EntityType } from '@shared/entity-types'
import { useApi } from '@/api/query'

/** The record count after a menu item (from the dashboard counts); nothing for zero. */
export function NavCount({ type }: { type?: EntityType }): ReactElement | null {
  const { data: dash } = useApi('app', 'dashboard')
  const n = type ? dash?.counts?.[type] : undefined
  if (!n) return null
  return (
    <span className="ml-auto text-meta font-normal text-muted-foreground tabular-nums">{n}</span>
  )
}
