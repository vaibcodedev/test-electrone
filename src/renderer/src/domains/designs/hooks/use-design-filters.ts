import { useMemo, useState } from 'react'
import type { DesignKind } from '@shared/domain/designs'

export interface DesignFilters {
  search: string
  setSearch: (v: string) => void
  kind: DesignKind | undefined
  setKind: (v: DesignKind | undefined) => void
  color: string | undefined
  setColor: (v: string | undefined) => void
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

/** The gallery's filter row: search, kind, colour, tag and «Обране». */
export function useDesignFilters(): DesignFilters {
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<DesignKind | undefined>()
  const [color, setColor] = useState<string | undefined>()
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  // The same object while nothing changes: the filter row (memo) is not drawn again when a design opens (?open=).
  return useMemo(() => {
    const narrowed = !!(kind || color || tagId || favorite)
    return {
      search,
      setSearch,
      kind,
      setKind,
      color,
      setColor,
      tagId,
      setTagId,
      favorite,
      setFavorite,
      narrowed,
      filtered: !!search || narrowed,
      reset: (): void => {
        setSearch('')
        setKind(undefined)
        setColor(undefined)
        setTagId(undefined)
        setFavorite(false)
      }
    }
  }, [search, kind, color, tagId, favorite])
}
