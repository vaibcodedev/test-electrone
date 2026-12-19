import { useCallback, useMemo, useState } from 'react'
import type { EntryKind, WordStage } from '@shared/domain/english'

export interface WordFilters {
  search: string
  setSearch: (v: string) => void
  stage: WordStage | undefined
  setStage: (v: WordStage | undefined) => void
  kind: EntryKind | undefined
  setKind: (v: EntryKind | undefined) => void
  tagId: string | undefined
  setTagId: (v: string | undefined) => void
  favorite: boolean
  setFavorite: (v: boolean) => void
  /** Anything chosen besides the search text. */
  narrowed: boolean
  /** Anything chosen at all, the search included. */
  filtered: boolean
  reset: () => void
}

/** The dictionary's filter row: search, stage, kind, tag and «Обране». */
export function useWordFilters(): WordFilters {
  const [search, setSearch] = useState('')
  const [stage, setStage] = useState<WordStage | undefined>()
  const [kind, setKind] = useState<EntryKind | undefined>()
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const narrowed = !!(stage || kind || tagId || favorite)
  const reset = useCallback((): void => {
    setSearch('')
    setStage(undefined)
    setKind(undefined)
    setTagId(undefined)
    setFavorite(false)
  }, [])
  // One object while nothing changed: the page keeps its header (toolbar) between record switches.
  return useMemo(
    () => ({
      search,
      setSearch,
      stage,
      setStage,
      kind,
      setKind,
      tagId,
      setTagId,
      favorite,
      setFavorite,
      narrowed,
      filtered: !!search || narrowed,
      reset
    }),
    [search, stage, kind, tagId, favorite, narrowed, reset]
  )
}
