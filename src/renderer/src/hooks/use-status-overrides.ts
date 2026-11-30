import { useCallback, useState } from 'react'

type Overrides<S> = Record<string, S>

/** Drops the overrides the server data has caught up with, and those of records that are gone. */
function prune<S>(
  overrides: Overrides<S>,
  items: readonly { id: string; status: S }[]
): Overrides<S> {
  const keys = Object.keys(overrides)
  if (!keys.length) return overrides
  const next = { ...overrides }
  for (const id of keys) {
    const server = items.find((x) => x.id === id)?.status
    if (!server || server === overrides[id]) delete next[id]
  }
  return Object.keys(next).length === keys.length ? overrides : next
}

/**
 * Optimistic statuses of a pipeline kanban: a dropped card moves at once, `drop` rolls it back on error.
 * New data is reconciled during render, not in an effect (react.dev, «You Might Not Need an Effect»).
 */
export function useStatusOverrides<S extends string>(
  items: readonly { id: string; status: S }[]
): {
  overrides: Overrides<S>
  set: (id: string, status: S) => void
  drop: (id: string) => void
} {
  const [overrides, setOverrides] = useState<Overrides<S>>({})
  const [seen, setSeen] = useState(items)
  if (seen !== items) {
    setSeen(items)
    setOverrides((o) => prune(o, items))
  }
  const set = useCallback(
    (id: string, status: S) => setOverrides((o) => ({ ...o, [id]: status })),
    []
  )
  const drop = useCallback(
    (id: string) =>
      setOverrides((o) => {
        const next = { ...o }
        delete next[id]
        return next
      }),
    []
  )
  return { overrides, set, drop }
}
