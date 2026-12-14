import type { ReactNode } from 'react'
import { ENTITY_META, type EntityType } from '@shared/entity-types'
import { quickAddSchema, searchQuerySchema, type SearchHit } from '@shared/domain/system'
import type { NavItem } from '@/app/navigation'
import { mdPreview } from '@/lib/format/format'
import { limitsOf } from '@/lib/form/limits'
import { SEARCH_PREFIX, suggestPrefixes } from '@/lib/platform/search-prefix'

export const SEARCH_LIMITS = limitsOf(searchQuerySchema)
export const QUICK_LIMITS = limitsOf(quickAddSchema)
export const NO_HITS: SearchHit[] = []
export const FAV_LIMIT = 5
export const FILTERED_RECENT_LIMIT = 20

export type PaletteRef = { type: EntityType; id: string }

/** cmdk item values: one place for the format the items and the selection fallback both use. */
export const VALUE = {
  hit: (h: PaletteRef) => `${h.type}:${h.id}`,
  recent: (r: PaletteRef) => `recent:${r.type}:${r.id}`,
  fav: (r: PaletteRef) => `fav:${r.type}:${r.id}`,
  nav: (path: string) => `nav:${path}`,
  prefix: (type: EntityType) => `prefix:${type}`,
  action: (id: string) => `action:${id}`
}

/** Where an item's Enter leads: a section (`nav:`) or a record (hit, recent, favourite); null for the rest. */
export function routeOfValue(value: string): string | null {
  if (value.startsWith('nav:')) return value.slice(4)
  const [type, id] = value.replace(/^(recent|fav):/, '').split(':')
  return id && Object.hasOwn(ENTITY_META, type) ? ENTITY_META[type as EntityType].route(id) : null
}

export interface PaletteAction {
  id: string
  label: string
  icon: ReactNode
  /** Extra words the action is found by («кошик» → Кошик, «бекап» → Налаштування). */
  keywords: string[]
  shortcut?: string
  run: () => void
}

/**
 * FTS snippet → plain text: no raw `**`, `#` or list dashes glued into one line (design-system §10).
 * mdPreview drops markers at line starts; a marker left after a sentence end («текст. - кеш») goes too,
 * while «a - b» and «2 * 3» stay as typed.
 */
export function cleanSnippet(text: string): string {
  return mdPreview(text).replace(/(^|[.:;!?…])\s*[-*+]\s+/g, (_: string, end: string) =>
    end ? `${end} ` : ''
  )
}

/** What the palette knows when it decides which groups to show and in which order. */
export interface PaletteState {
  /** The trimmed text; `needle` is it in lower case. */
  query: string
  text: string
  /** «?»: the list of prefixes instead of results. */
  help: boolean
  type: EntityType | null
  term: string
  failed: boolean
  isFetching: boolean
  grouped: [EntityType, SearchHit[]][]
  recent: PaletteRef[]
  recentLoaded: boolean
  favs: PaletteRef[]
  showRecent: boolean
  offerAi: boolean
  /** «Ідеї» is in the menu: «Додати як ідею» may be offered. */
  ideasShown: boolean
  nav: NavItem[]
  actions: PaletteAction[]
}

export interface PaletteSections {
  navMatches: NavItem[]
  actionMatches: PaletteAction[]
  suggestions: EntityType[]
  suggestFirst: boolean
  placesFirst: boolean
  offerAdd: boolean
  filterEmpty: boolean
  /** cmdk values in display order: an empty or stale selection falls back to the first. */
  values: string[]
}

/** Which groups the palette shows, in which order, and the values of their items. */
export function paletteSections(s: PaletteState): PaletteSections {
  const { query, help, type, term } = s
  const needle = query.toLowerCase()
  const hitCount = s.grouped.reduce((n, [, list]) => n + list.length, 0)
  // A type filter is about records only: sections and actions step aside.
  const placesOff = help || !!type
  const navMatches = placesOff
    ? []
    : query
      ? s.nav.filter((n) => n.label.toLowerCase().includes(needle))
      : s.nav
  const actionMatches = placesOff
    ? []
    : query
      ? s.actions.filter(
          (a) =>
            a.label.toLowerCase().includes(needle) || a.keywords.some((k) => k.includes(needle))
        )
      : s.actions
  const suggestions = type ? [] : suggestPrefixes(s.text)
  // «?» or a typed prefix («нт»): the filter stands above the results. A section name still wins (placesFirst).
  const suggestFirst = help || (!!suggestions[0] && SEARCH_PREFIX[suggestions[0]] === needle)
  // «нала», «кошик»: the typed text starts a section or an action name, so Enter should open that place,
  // not a record that merely mentions the word.
  const placesFirst =
    !!query &&
    (navMatches.some((n) => n.label.toLowerCase().startsWith(needle)) ||
      actionMatches.some(
        (a) =>
          a.label.toLowerCase().startsWith(needle) || a.keywords.some((k) => k.startsWith(needle))
      ))
  // Nothing found: the typed text is most likely a thought worth keeping. A failed search has found nothing yet.
  const offerAdd =
    s.ideasShown &&
    !!query &&
    !placesOff &&
    suggestions.length === 0 &&
    !s.failed &&
    !s.isFetching &&
    hitCount === 0 &&
    navMatches.length === 0 &&
    actionMatches.length === 0
  // A filter that has nothing to show offers the way back to the whole search.
  const filterEmpty =
    !!type &&
    !s.failed &&
    (term ? !s.isFetching && hitCount === 0 : s.recentLoaded && s.recent.length === 0)
  const suggestValues = suggestions.map(VALUE.prefix)
  const hitValues = s.grouped.flatMap(([, list]) => list.map(VALUE.hit))
  const placeValues = [
    ...navMatches.map((n) => VALUE.nav(n.path)),
    ...actionMatches.map((a) => VALUE.action(a.id))
  ]
  // Values in display order. An empty or stale selection falls back to the first visible item: with
  // shouldFilter=false cmdk doesn't select async results itself, and Enter did nothing.
  const values = [
    ...(s.failed ? [VALUE.action('retry')] : []),
    ...(placesFirst ? placeValues : []),
    ...(suggestFirst ? suggestValues : []),
    ...hitValues,
    ...(suggestFirst ? [] : suggestValues),
    ...(filterEmpty ? [VALUE.action('search-all')] : []),
    ...(s.offerAi ? [VALUE.action('ask-ai')] : []),
    ...(offerAdd ? [VALUE.action('add-idea')] : []),
    ...(s.showRecent ? s.recent.map(VALUE.recent) : []),
    ...(!query ? s.favs.map(VALUE.fav) : []),
    ...(placesFirst ? [] : placeValues)
  ]
  return {
    navMatches,
    actionMatches,
    suggestions,
    suggestFirst,
    placesFirst,
    offerAdd,
    filterEmpty,
    values
  }
}
