/** Pure rules of «Закладки»: list order, what «У читанні» derives, how an edited address is kept. */
import { desc, sql, type SQL } from 'drizzle-orm'
import type { BookmarkListQuery } from '@shared/domain/bookmarks'
import { hostOf, normalizeLinkUrl } from '@shared/url'
import { bookmarks } from '../../db/schema'
import { now } from '../../core/util'

type Row = typeof bookmarks.$inferSelect

/** A title the app put there itself (the host, the address): the site's own title may replace it. */
export const isFallbackTitle = (title: string, url: string): boolean => {
  const t = title.trim()
  return !t || t === url || t === hostOf(url) || t === 'Нова закладка'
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
