/**
 * What every edit from the phone goes through before the module's own update: the record is still there, it is the
 * version the phone saw (else refused: the computer's later change is never overwritten), and a text the phone saw
 * with hidden links gets those links back.
 *
 * Hidden links: the phone's copy shows a link to a record it never gets (a debt with Борги off, a record in the trash)
 * as PHONE_HIDDEN_LINK. A changed text keeps the placeholders where the person left them: they turn back into the
 * links, in order. All of them removed — the person removed the links. Some removed — which ones is unknown: refused.
 * A placeholder where Vault hides nothing any more (Борги switched on, a record back from the trash) — which link it
 * stood for is unknown too: refused, never saved as text.
 */
import { UserError } from '../../../core/util'
import {
  goneLinks,
  hiddenLinksIn,
  hiddenTypes,
  PHONE_HIDDEN_LINK,
  phoneSafeText,
  type HiddenLinks
} from '../safe-text'
import type { ApplyContext } from './types'

export const RECORD_GONE = 'Запису вже немає у Vault — можливо, його видалено на комп’ютері'
export const EDITED_LATER =
  'Запис змінили на комп’ютері пізніше — оновіть копію на телефоні й повторіть правку'
export const HIDDEN_LINKS =
  'У тексті є посилання на записи, яких телефон не показує, і частину з них прибрано — змініть цей текст на комп’ютері'
export const NOTHING_CHANGED = 'Правка нічого не змінює'
export const HIDDEN_LINKS_SHOWN =
  'Телефон бачив тут «[прихований запис]», а Vault уже показує це посилання — оновіть копію на телефоні й повторіть правку'

/** The record as Vault has it, if it is the version the phone saw. */
export function sameVersion<T extends { updatedAt: number }>(
  current: T | null | undefined,
  baseUpdatedAt: number
): T {
  if (!current) throw new UserError(RECORD_GONE)
  if (current.updatedAt !== baseUpdatedAt) throw new UserError(EDITED_LATER)
  return current
}

/** The links the phone's copy hides in `text` (types it never gets, records not live). */
async function hiddenOf(ctx: ApplyContext, text: string): Promise<HiddenLinks> {
  const types = hiddenTypes(ctx.sections)
  return { types, refs: await goneLinks(text, types, ctx.api.mentions) }
}

/**
 * `next` with the hidden links of `current` back in place of their placeholders; null — can't tell which went. Throws
 * when `next` has placeholders and `current` hides nothing now.
 */
export async function keepHiddenLinks(
  ctx: ApplyContext,
  next: string,
  current: string
): Promise<string | null> {
  const links = hiddenLinksIn(current, await hiddenOf(ctx, current))
  const parts = next.split(PHONE_HIDDEN_LINK)
  if (parts.length === 1) return next
  if (!links.length) throw new UserError(HIDDEN_LINKS_SHOWN)
  if (parts.length - 1 !== links.length) return null
  return parts.reduce((out, part, i) => out + links[i - 1] + part)
}

/** The text as the phone's copy showed it. */
export async function shownText(ctx: ApplyContext, text: string): Promise<string> {
  return phoneSafeText(text, await hiddenOf(ctx, text))
}

/**
 * The patch with the hidden links of the record's texts kept. Throws when the patch is empty (the phone never sends
 * one) or a text lost some of its hidden links.
 */
export async function guardTexts<P extends object>(
  ctx: ApplyContext,
  patch: P,
  current: object
): Promise<P> {
  if (!Object.keys(patch).length) throw new UserError(NOTHING_CHANGED)
  const out = { ...patch } as Record<string, unknown>
  const was = current as Record<string, unknown>
  for (const [key, value] of Object.entries(out)) {
    const before = was[key]
    if (typeof value !== 'string' || typeof before !== 'string') continue
    const kept = await keepHiddenLinks(ctx, value, before)
    if (kept === null) throw new UserError(HIDDEN_LINKS)
    out[key] = kept
  }
  return out as P
}
