import { useCallback, useMemo, useState } from 'react'
import type { LogRow } from '../../../model/log-rows'
import { findMatches, matchesByRow, type LogMatch } from '../../../model/log-search'
import type { Reveal } from '../log-body'

export interface LogSearch {
  open: boolean
  setOpen: (open: boolean) => void
  query: string
  setQuery: (query: string) => void
  matches: LogMatch[]
  capped: boolean
  byRow: Map<number, LogMatch[]>
  /** Index of the current match (0-based), -1 when there are none. */
  active: number
  activeMatch: LogMatch | undefined
  next: () => void
  prev: () => void
  /** Where to bring the log after the last move; null before the first one. */
  reveal: Reveal | null
}

const NONE: LogMatch[] = []
const NO_ROWS = new Map<number, LogMatch[]>()

/**
 * Search in the log: the matches, the current one, and moving between them (wrapping round). A new query starts
 * at the last match, the one nearest to the newest output.
 */
export function useLogSearch(rows: LogRow[]): LogSearch {
  const [open, setOpen] = useState(false)
  const [query, setQueryState] = useState('')
  const [cursor, setCursor] = useState(0)
  const [reveal, setReveal] = useState<Reveal | null>(null)

  const result = useMemo(
    () => (open ? findMatches(rows, query) : { matches: NONE, capped: false }),
    [open, rows, query]
  )
  const { matches, capped } = result
  const byRow = useMemo(() => (open ? matchesByRow(matches) : NO_ROWS), [open, matches])
  const active = matches.length === 0 ? -1 : Math.min(cursor, matches.length - 1)

  const go = useCallback((index: number, list: LogMatch[]): void => {
    setCursor(index)
    if (list[index]) setReveal({ row: list[index].row })
  }, [])
  const setQuery = useCallback(
    (next: string): void => {
      setQueryState(next)
      const found = findMatches(rows, next).matches
      go(Math.max(found.length - 1, 0), found)
    },
    [rows, go]
  )
  const step = (by: number): void => {
    if (matches.length > 0) go((active + by + matches.length) % matches.length, matches)
  }

  return {
    open,
    setOpen,
    query,
    setQuery,
    matches,
    capped,
    byRow,
    active,
    activeMatch: matches[active],
    next: () => step(1),
    prev: () => step(-1),
    reveal
  }
}
