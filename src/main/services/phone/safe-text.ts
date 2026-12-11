/**
 * Record links in free text (`[Монобанк](vault:debt/…)` in a note) carry the linked record's name. For the phone such
 * a link loses its label and id when the record is never shown there: a local project always, a debt or a finance
 * plan when its section is off, and a record in the trash (or deleted for good). Like `aiSafeText`, applied to every
 * string of the snapshot.
 */
import type { MentionsApi } from '@shared/api'
import type { EntityRef } from '@shared/domain/common'
import type { EntityType } from '@shared/entity-types'
import type { PhoneSection } from '@shared/domain/phone/snapshot'
import { findWikiLinks, refKey, replaceWikiLinks } from '@shared/wikilinks'

/** What a hidden link turns into. */
export const PHONE_HIDDEN_LINK = '[прихований запис]'

/** Links the phone shows only by this placeholder: whole types, and single records (`type:id`). */
export interface HiddenLinks {
  types: ReadonlySet<EntityType>
  refs?: ReadonlySet<string>
}

/** Types the phone never shows, for the chosen sections. */
export function hiddenTypes(chosen: readonly PhoneSection[]): Set<EntityType> {
  const hidden = new Set<EntityType>(['devProject'])
  if (!chosen.includes('debts')) hidden.add('debt')
  if (!chosen.includes('plans')) hidden.add('finplan')
  return hidden
}

const isHidden = (ref: EntityRef, hidden: HiddenLinks): boolean =>
  hidden.types.has(ref.type) || !!hidden.refs?.has(refKey(ref))

/** The links of `text` the phone shows only as PHONE_HIDDEN_LINK, in order, as Vault keeps them. */
export function hiddenLinksIn(text: string, hidden: HiddenLinks): string[] {
  return findWikiLinks(text)
    .filter((m) => isHidden(m.ref, hidden))
    .map((m) => text.slice(m.start, m.end))
}

export function phoneSafeText(text: string, hidden: HiddenLinks): string {
  return replaceWikiLinks(text, (m) =>
    isHidden(m.ref, hidden) ? PHONE_HIDDEN_LINK : text.slice(m.start, m.end)
  )
}

/** Every string inside `value` (objects and arrays, recursively) made safe. */
export function phoneSafe<T>(value: T, hidden: HiddenLinks): T {
  if (typeof value === 'string') return phoneSafeText(value, hidden) as T
  if (Array.isArray(value)) return value.map((v: unknown) => phoneSafe(v, hidden)) as T
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, phoneSafe(v, hidden)])) as T
  return value
}

/** Records the strings inside `value` link to, except those of hidden types (they go anyway). */
function linkedRefs(value: unknown, types: ReadonlySet<EntityType>): Map<string, EntityRef> {
  const out = new Map<string, EntityRef>()
  const walk = (v: unknown): void => {
    if (typeof v === 'string') {
      for (const m of findWikiLinks(v)) if (!types.has(m.ref.type)) out.set(refKey(m.ref), m.ref)
    } else if (Array.isArray(v)) for (const x of v) walk(x)
    else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x)
  }
  walk(value)
  return out
}

/** `MentionsApi.resolve` takes this many refs at a time. */
const RESOLVE_BATCH = 200

/**
 * The linked records that are not live (in the trash, or gone for good): their names stay on the computer. One batch
 * lookup per 200 distinct links; nothing to ask when the text has no links.
 */
export async function goneLinks(
  value: unknown,
  types: ReadonlySet<EntityType>,
  mentions: Pick<MentionsApi, 'resolve'>
): Promise<Set<string>> {
  const refs = [...linkedRefs(value, types).values()]
  const gone = new Set<string>()
  for (let i = 0; i < refs.length; i += RESOLVE_BATCH)
    for (const r of await mentions.resolve(refs.slice(i, i + RESOLVE_BATCH)))
      if (r.state !== 'live') gone.add(refKey(r))
  return gone
}
