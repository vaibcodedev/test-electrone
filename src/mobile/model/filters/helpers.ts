/** Pieces every section's filter row shares: the search, «Обране», «Мітка», counts. */
import { naturalCompare } from '@shared/natural-sort'
import type { Choice, Control, FilterState } from './types'

/** Ids of the shared controls (the store keeps them per section). */
export const FAVORITE = 'favorite'
export const TAG = 'tag'
/** The value «Обране» is on with. */
export const ON = '1'

export const valueOf = (state: FilterState, id: string): string | undefined => state.values[id]

/** As Vault's search: the whole query, any case, inside any of the fields. */
export function contains(state: FilterState, texts: (string | null | undefined)[]): boolean {
  const q = state.search.trim().toLocaleLowerCase('uk')
  return !q || texts.some((t) => !!t && t.toLocaleLowerCase('uk').includes(q))
}

interface Marked {
  tags: string[]
  favorite?: boolean
}

/** The search, «Обране» and the tag — what the page's chip counters are counted under. */
export function matchesBase<T extends Marked>(
  r: T,
  state: FilterState,
  text: (r: T) => (string | null | undefined)[]
): boolean {
  const tag = valueOf(state, TAG)
  if (tag !== undefined && !r.tags.includes(tag)) return false
  if (valueOf(state, FAVORITE) === ON && !r.favorite) return false
  return contains(state, text(r))
}

/** How many records have each value. */
export function countBy<T>(records: readonly T[], key: (r: T) => string): Map<string, number> {
  const out = new Map<string, number>()
  for (const r of records) out.set(key(r), (out.get(key(r)) ?? 0) + 1)
  return out
}

/** The values in the given order with their counts (the chips hide the zeros themselves, keeping the chosen one). */
export const choices = (
  values: readonly string[],
  counts: ReadonlyMap<string, number>,
  label: (value: string) => string
): Choice[] =>
  values.map((value) => ({ value, label: label(value), count: counts.get(value) ?? 0 }))

/** «Обране»: only while the section has favourites (or it is on, so it can be turned off). */
export function favoriteControl(records: readonly Marked[], state: FilterState): Control[] {
  const on = valueOf(state, FAVORITE) === ON
  return on || records.some((r) => r.favorite)
    ? [{ kind: 'favorite', id: FAVORITE, value: on }]
    : []
}

/** «Мітка»: the tags the section's records carry, with their counts; the chosen one stays even at 0. */
export function tagControl(records: readonly Marked[], state: FilterState): Control[] {
  const value = valueOf(state, TAG)
  const counts = countBy(
    records.flatMap((r) => r.tags),
    (t) => t
  )
  if (value !== undefined && !counts.has(value)) counts.set(value, 0)
  if (!counts.size) return []
  const names = [...counts.keys()].sort(naturalCompare)
  return [
    {
      kind: 'pick',
      id: TAG,
      icon: 'tag',
      placeholder: 'Мітка',
      resetLabel: 'Скинути мітку',
      find: 'Знайти мітку…',
      value,
      groups: [{ options: names.map((n) => ({ value: n, label: n, count: counts.get(n) })) }]
    }
  ]
}

/** «Обране» and «Мітка» — the end of most rows, before the search. */
export const markControls = (records: readonly Marked[], state: FilterState): Control[] => [
  ...favoriteControl(records, state),
  ...tagControl(records, state)
]
