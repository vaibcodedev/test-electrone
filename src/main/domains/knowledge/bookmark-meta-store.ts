/**
 * The bookmarks side of «Підтягувати дані сайтів» (LinkMetaStore): what the reader needs about a bookmark, writing
 * what the site said, and which bookmarks still have no icon. The service never imports a domain.
 */
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm'
import { MAX } from '@shared/domain/limits'
import { BOOKMARK_DESCRIPTION_MAX, type Bookmark } from '@shared/domain/bookmarks'
import { bookmarks } from '../../db/schema'
import type { SoftRepository } from '../../core/soft-repository'
import { now } from '../../core/util'
import type { LinkMetaFound, LinkMetaStore, LinkMetaTarget } from '../../services/link-meta'
import type { ModuleContext } from '../context'
import { isFallbackTitle } from './bookmark-rules'

export type BookmarkRow = typeof bookmarks.$inferSelect
export const clip = (text: string, max: number): string =>
  text.length > max ? text.slice(0, max) : text

export class BookmarkMetaStore implements LinkMetaStore {
  constructor(
    protected readonly m: ModuleContext,
    protected readonly repo: SoftRepository<BookmarkRow, Bookmark>
  ) {}

  target(id: string): LinkMetaTarget | null {
    const row = this.repo.row(id)
    return row
      ? {
          url: row.url,
          customImage: row.imageCustom,
          hasImage: !!row.imagePath,
          hasIcon: !!row.faviconPath
        }
      : null
  }

  /**
   * `metaFetchedAt` is stamped on every read, found or not, and every read looks for the icon: it is also «the icon
   * was last looked for», so a site that never gives one is not asked again before the week is out.
   */
  iconless(limit: number, checkedBefore: number | null): string[] {
    return (
      this.m.db.orm
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(
          and(
            isNull(bookmarks.deletedAt),
            isNull(bookmarks.faviconPath),
            // LIKE ignores the case of ASCII letters: «HTTPS://» too.
            or(sql`${bookmarks.url} LIKE 'http://%'`, sql`${bookmarks.url} LIKE 'https://%'`),
            checkedBefore === null
              ? undefined
              : or(
                  isNull(bookmarks.metaFetchedAt),
                  sql`${bookmarks.metaFetchedAt} < ${checkedBefore}`
                )
          )
        )
        // NULL first in SQLite's ascending order: never read — first.
        .orderBy(asc(bookmarks.metaFetchedAt), asc(bookmarks.createdAt))
        .limit(limit)
        .all()
        .map((r) => r.id)
    )
  }

  apply(id: string, url: string, found: LinkMetaFound | null): { replaced: string[] } | null {
    return this.m.db.tx(() => {
      const row = this.repo.row(id)
      if (!row || row.url !== url) return null
      const at = now()
      if (!found) {
        this.m.db.orm.update(bookmarks).set({ metaFetchedAt: at }).where(eq(bookmarks.id, id)).run()
        return { replaced: [] }
      }
      // The person's own title and description stay; the site fills only what the app put there itself.
      const title =
        found.title && isFallbackTitle(row.title, row.url)
          ? clip(found.title, MAX.title)
          : row.title
      const description = row.description.trim()
        ? row.description
        : clip(found.description, BOOKMARK_DESCRIPTION_MAX)
      const values = {
        title,
        description,
        siteName: found.siteName ?? row.siteName,
        faviconPath: found.faviconPath ?? row.faviconPath,
        // A picture the person chose stays (the service doesn't even download the site's one).
        imagePath: row.imageCustom ? row.imagePath : (found.imagePath ?? row.imagePath),
        metaFetchedAt: at
      }
      // Not repo.patch: the site's data is not the person's edit (updatedAt and «Змінено» stay).
      const updated = this.m.db.orm
        .update(bookmarks)
        .set(values)
        .where(and(eq(bookmarks.id, id), isNull(bookmarks.deletedAt)))
        .returning()
        .get()
      if (updated) this.m.repo.search.indexRow('bookmark', updated)
      const replaced = [
        found.faviconPath && row.faviconPath !== found.faviconPath ? row.faviconPath : null,
        !row.imageCustom && found.imagePath && row.imagePath !== found.imagePath
          ? row.imagePath
          : null
      ].filter((p): p is string => !!p)
      return { replaced }
    })
  }
}
