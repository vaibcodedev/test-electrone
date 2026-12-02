import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

/** `[ns, method, arg ?? null]` → what `useApi(ns, method, arg)` should answer (see api/query.ts). */
export type QuerySeed = [key: unknown[], data: unknown]

/** Fills the fresh per-story query cache before the first render. */
export function SeedQueries({
  entries,
  children
}: {
  entries: QuerySeed[]
  children: ReactNode
}): ReactElement {
  const client = useQueryClient()
  useState(() => entries.forEach(([key, data]) => client.setQueryData(key, data)))
  return <>{children}</>
}
