/**
 * Record links in free text (`[Монобанк](vault:debt/…)` in a note) carry the linked record's name. For the phone such
 * a link loses its label and id when the record is never shown there: a local project always, a debt or a finance
 * plan when its section is off. Like `aiSafeText`, applied to every string of the snapshot.
 */
import type { EntityType } from '@shared/entity-types'
import type { PhoneSection } from '@shared/domain/phone/snapshot'
import { replaceWikiLinks } from '@shared/wikilinks'

/** What a hidden link turns into. */
export const PHONE_HIDDEN_LINK = '[прихований запис]'

/** Types the phone never shows, for the chosen sections. */
export function hiddenTypes(chosen: readonly PhoneSection[]): Set<EntityType> {
  const hidden = new Set<EntityType>(['devProject'])
  if (!chosen.includes('debts')) hidden.add('debt')
  if (!chosen.includes('plans')) hidden.add('finplan')
  return hidden
}

export function phoneSafeText(text: string, hidden: ReadonlySet<EntityType>): string {
  return replaceWikiLinks(text, (m) =>
    hidden.has(m.ref.type) ? PHONE_HIDDEN_LINK : text.slice(m.start, m.end)
  )
}

/** Every string inside `value` (objects and arrays, recursively) made safe. */
export function phoneSafe<T>(value: T, hidden: ReadonlySet<EntityType>): T {
  if (typeof value === 'string') return phoneSafeText(value, hidden) as T
  if (Array.isArray(value)) return value.map((v: unknown) => phoneSafe(v, hidden)) as T
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, phoneSafe(v, hidden)])) as T
  return value
}
