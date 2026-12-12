/** Pure rules of «Закладки»: list order, what «У читанні» derives, how an edited address is kept. */
import { and, desc, eq, gt, or, sql, type SQL } from 'drizzle-orm'
import type { Bookmark, BookmarkListQuery } from '@shared/domain/bookmarks'
import { DRAFT_TITLES } from '@shared/entity-types'
import { hostOf, normalizeLinkUrl } from '@shared/url'
import { bookmarks } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { EntityDescriptor } from '../../core/registry'
import { now } from '../../core/util'

type Row = typeof bookmarks.$inferSelect

/** A title the app put there itself (the host, the address): the site's own title may replace it. */
export const isFallbackTitle = (title: string, url: string): boolean => {
  const t = title.trim()
  return !t || t === url || t === hostOf(url) || t === 'Нова закладка'
}

/**
 * After «Скасувати» the site is read again when the revert brought back an older address, or the app's own fallback
 * title over the site's one: the site's data arrived while the bookmark was in «Редагувати» and was rolled back
 * with the edit, but its `metaFetchedAt` (a system field) stayed — without a new read the host would stay forever.
 */
export function readAgainAfterRevert(
  r: Record<string, unknown>,
  before: Record<string, unknown>
): boolean {
  const url = String(r.url)
  if (!/^https?:\/\//i.test(url)) return false
  return (
    url !== before.url ||
    (isFallbackTitle(String(r.title), url) && !isFallbackTitle(String(before.title), url))
  )
}

export function orderOf(sort: BookmarkListQuery['sort']): SQL[] {
  switch (sort) {
    case 'title':
      return [sql`ulower(${bookmarks.title}) ASC`]
    case 'opened':
      // Opened ones by the last time, never opened after them (newest first).
      return [
        sql`${bookmarks.lastOpenedAt} IS NULL`,
        desc(bookmarks.lastOpenedAt),
        desc(bookmarks.createdAt)
      ]
    default:
      return [desc(bookmarks.createdAt)]
  }
}

/**
 * Done / finishedAt follow the status only while reading. Setting a status past the queue, progress or a rating
 * (the AI chat, an import) turns reading on: such a bookmark is being read.
 */
export function deriveReading(
  data: Record<string, unknown>,
  current?: Row
): Record<string, unknown> {
  let out = data
  const tracks =
    (data.status !== undefined && data.status !== 'queue') ||
    (typeof data.progress === 'number' && data.progress > 0) ||
    (typeof data.rating === 'number' && data.rating > 0)
  // On create the schema's default (false) is not a choice; on update only an explicit switch-off wins.
  if (tracks && !current?.reading && (!current || data.reading === undefined))
    out = { ...out, reading: true }
  const reading = (out.reading as boolean | undefined) ?? current?.reading ?? false
  if (!reading || out.status === undefined) return out
  const wasDone = current?.status === 'done'
  if (out.status === 'done' && !wasDone) return { ...out, finishedAt: now(), progress: 100 }
  if (out.status !== 'done' && wasDone) return { ...out, finishedAt: null }
  return out
}

/** A changed address: the old site's pictures and name go, the new site is read. */
export function normalizeUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined
  return normalizeLinkUrl(url) ?? url.trim()
}

/**
 * An empty «Без посилання» stub: no address, no text, no tags, nothing tracked, and a title the app gave itself
 * (empty or «Нова закладка»). Anything the person wrote or set — even just a title — makes it theirs.
 */
export function isEmptyStub(b: Bookmark): boolean {
  const title = b.title.trim()
  const named = !title || (DRAFT_TITLES.bookmark ?? []).includes(title)
  return (
    named &&
    !b.url.trim() &&
    !b.notes.trim() &&
    !b.description.trim() &&
    !b.imagePath &&
    !b.reading &&
    b.progress === 0 &&
    b.rating === 0 &&
    b.tags.length === 0
  )
}

/** «У читанні», a rating or some progress: the person's marks, which a draft never has (it is not reused). */
function isTracked(orm: Orm, id: string): boolean {
  return !!orm
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .where(
      and(
        eq(bookmarks.id, id),
        or(eq(bookmarks.reading, true), gt(bookmarks.rating, 0), gt(bookmarks.progress, 0))
      )
    )
    .get()
}

/** Read from the site or chosen by the person: never rolled back by «Скасувати», not exported as the person's text. */
export const BOOKMARK_SYSTEM_FIELDS = [
  'siteName',
  'faviconPath',
  'imagePath',
  'imageCustom',
  'lastOpenedAt',
  'metaFetchedAt'
]

/** An untouched «Нова закладка»: no address or text, and none of the reading marks (numbers, not text). */
/** `orm` is read per call: the database is opened after the modules are built. */
export function bookmarkDraft(orm: () => Orm): NonNullable<EntityDescriptor['draft']> {
  return {
    titleField: 'title',
    contentFields: ['url', 'notes', 'description', 'imagePath'],
    hasChildren: (id) => isTracked(orm(), id)
  }
}
