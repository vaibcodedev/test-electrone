import { useMemo } from 'react'
import type { EntitySummary } from '@shared/domain/common'
import type { SearchHit } from '@shared/domain/system'
import type { EntityType } from '@shared/entity-types'
import { useApi } from '@/api/query'
import { PREFIX_HELP, parseSearch } from '@/lib/platform/search-prefix'
import { FAV_LIMIT, FILTERED_RECENT_LIMIT, NO_HITS } from '../model/palette'

export interface PaletteSearch {
  query: string
  /** «?»: the list of prefixes instead of results. */
  help: boolean
  type: EntityType | null
  /** What is searched for («сн: debounce» → «debounce»). */
  term: string
  grouped: [EntityType, SearchHit[]][]
  isFetching: boolean
  failed: boolean
  refetch: () => void
  showRecent: boolean
  recent: EntitySummary[]
  recentLoaded: boolean
  favs: EntitySummary[]
  offerAi: boolean
}

/** Everything the palette reads for the typed text: search hits by type, «Нещодавні», «Обране», whether AI is on. */
export function usePaletteSearch(open: boolean, text: string): PaletteSearch {
  const query = text.trim()
  // «сн: debounce» → snippets only; `term` is what is searched for. «?» lists the prefixes instead.
  const help = query === PREFIX_HELP
  const parsed = parseSearch(text)
  const type = parsed.type
  const term = help ? '' : parsed.query
  const {
    data: rawHits = [],
    isFetching,
    isError,
    refetch
  } = useApi(
    'search',
    'query',
    { text: term, types: type ? [type] : undefined, limit: 60 },
    { enabled: open && term.length > 0, placeholderData: (prev) => prev }
  )
  // Results of the previous query stay while the next one loads; once the field is cleared there are none.
  // The type is checked here too: the kept results may belong to the previous filter.
  const hits = useMemo(
    () => (!term ? NO_HITS : type ? rawHits.filter((h) => h.type === type) : rawHits),
    [term, type, rawHits]
  )
  const failed = !!term && isError
  const showRecent = !term && !help
  const recentList = useApi(
    'search',
    'recent',
    type ? { limit: FILTERED_RECENT_LIMIT, types: [type] } : 8,
    { enabled: open && showRecent }
  )
  // «Обране» under «Нещодавні»: a record may be in both, their cmdk values differ.
  const { data: favAll = [] } = useApi('pins', 'list', 'favorite', { enabled: open && !query })
  // «Спитати ШІ: …» only once AI is switched on (the chat itself explains a missing key).
  const { data: aiStatus } = useApi('ai', 'status', undefined, { enabled: open })

  const grouped = useMemo(() => {
    const map = new Map<EntityType, SearchHit[]>()
    for (const h of hits) map.set(h.type, [...(map.get(h.type) ?? []), h])
    return [...map.entries()]
  }, [hits])

  return {
    query,
    help,
    type,
    term,
    grouped,
    isFetching,
    failed,
    refetch: () => void refetch(),
    showRecent,
    recent: recentList.data ?? [],
    recentLoaded: recentList.isSuccess,
    favs: favAll.slice(0, FAV_LIMIT),
    offerAi: !!term && !type && !!aiStatus?.settings.enabled
  }
}
