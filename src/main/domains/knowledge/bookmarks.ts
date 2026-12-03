/**
 * «Закладки»: a plain link by default, «У читанні» tracks status / progress / rating. Pasted links are normalised
 * and checked for duplicates; the site's own data is read in the background by the link-meta service (this part
 * is its store: the service never imports a domain).
 */
import { and, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import type { BookmarksApi } from '@shared/api'
import { chipCountsQuerySchema, pageSchema, type ChipCountsQuery } from '@shared/domain/common'
import { MAX } from '@shared/domain/limits'
import { hostOf, linkKey, normalizeLinkUrl } from '@shared/url'
import {
  BOOKMARK_DESCRIPTION_MAX,
  bookmarkFromUrlSchema,
  bookmarkInputSchema,
  bookmarkListQuerySchema,
  bookmarkPatchSchema,
  guessBookmarkKind,
  type Bookmark
} from '@shared/domain/bookmarks'
import { fileSourceSchema } from '@shared/domain/designs'
import { bookmarks } from '../../db/schema'
import type { SoftRepository } from '../../core/soft-repository'
import { hasTraces } from '../../core/traces'
import { now, UserError } from '../../core/util'
import type {
  LinkHints,
  LinkMetaFound,
  LinkMetaStore,
  LinkMetaTarget
} from '../../services/link-meta'
import { idArg, splitTags, updateArgs, type ModuleContext } from '../context'
import {
  deriveReading,
  isEmptyStub,
  isFallbackTitle,
  normalizeUrl,
  orderOf
} from './bookmark-rules'

/** What the bookmarks need from «Підтягувати дані сайтів» (container: LinkMetaService). */
export interface LinkMetaScheduler {
  schedule(id: string, hints?: LinkHints): void
  refresh(id: string): Promise<boolean>
}

/** Unit tests and builds without the service: nothing is read. */
export const NO_LINK_META: LinkMetaScheduler = {
  schedule: () => undefined,
  refresh: async () => false
}

type Row = typeof bookmarks.$inferSelect
const clip = (text: string, max: number): string => (text.length > max ? text.slice(0, max) : text)

export class BookmarkLinks implements LinkMetaStore {
  constructor(
    private readonly m: ModuleContext,
    private readonly repo: SoftRepository<Row, Bookmark>,
    private readonly meta: () => LinkMetaScheduler
  ) {}

  /* ───────── LinkMetaStore ───────── */

  target(id: string): LinkMetaTarget | null {
    const row = this.repo.row(id)
    return row ? { url: row.url, customImage: row.imageCustom } : null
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

  /** «Читаю» on the home page: bookmarks «У читанні» being read, last edited first. */
  readingNow(limit: number): Bookmark[] {
    return this.repo.listWhere(
      [eq(bookmarks.reading, true), eq(bookmarks.status, 'in_progress')],
      undefined,
      limit
    )
  }

  /* ───────── API ───────── */

  /** The live bookmark of the same page (linkKey: http/https, «www.», a trailing slash are the same page). */
  findByLink(url: string): Bookmark | null {
    const key = linkKey(url)
    const host = hostOf(url)
    if (!key || !host) return null
    const candidates = this.repo.listWhere(
      [sql`instr(ulower(${bookmarks.url}), ${host.toLocaleLowerCase('uk')}) > 0`],
      [desc(bookmarks.createdAt)],
      200
    )
    return candidates.find((b) => linkKey(b.url) === key) ?? null
  }

  /** Empty «Без посилання» stubs (see isEmptyStub); a pinned, ★, linked or attached one is never among them. */
  private emptyStubs(): Bookmark[] {
    return this.repo
      .listWhere([eq(bookmarks.url, ''), sql`NOT ${this.repo.isFavorite()}`])
      .filter((b) => isEmptyStub(b) && !hasTraces(this.m.db.orm, { type: 'bookmark', id: b.id }))
  }

  private filters(q: ChipCountsQuery): (SQL | undefined)[] {
    return [
      this.repo.hasTag(q.tagId),
      this.repo.onlyFavorites(q.favorite),
      this.repo.matches(q.search, [
        bookmarks.title,
        bookmarks.url,
        bookmarks.notes,
        bookmarks.description,
        bookmarks.siteName
      ])
    ]
  }

  api(): BookmarksApi {
    const repo = this.repo
    return {
      list: async (query) => {
        const q = bookmarkListQuerySchema.parse(query ?? {})
        const page = pageSchema.parse(query ?? {})
        const reading = q.reading || q.status !== undefined
        return repo.listFavoritesFirst(
          [
            q.kind ? eq(bookmarks.kind, q.kind) : undefined,
            reading ? eq(bookmarks.reading, true) : undefined,
            q.status ? eq(bookmarks.status, q.status) : undefined,
            ...this.filters(q)
          ],
          orderOf(q.sort),
          page.limit,
          page.offset
        )
      },
      get: async (id) => repo.get(idArg.parse(id)),
      create: async (input) => {
        const [data, tagIds] = splitTags(bookmarkInputSchema.parse(input))
        const url = normalizeUrl(data.url) ?? ''
        const values = deriveReading({ ...data, url })
        const created = repo.insert(values as never, tagIds)
        if (/^https?:\/\//i.test(created.url)) this.meta().schedule(created.id)
        return created
      },
      update: async (args) => {
        const { id, patch } = updateArgs(bookmarkPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch as Record<string, unknown> & { tagIds?: string[] })
        const current = repo.rowOrThrow(id)
        const url = normalizeUrl(data.url)
        const moved = url !== undefined && url !== current.url
        const values = deriveReading(
          moved
            ? {
                ...data,
                url,
                siteName: null,
                faviconPath: null,
                // A picture the person chose goes with the record to the new address.
                ...(current.imageCustom ? {} : { imagePath: null }),
                metaFetchedAt: null
              }
            : { ...data, ...(url !== undefined ? { url } : {}) },
          current
        )
        const updated = repo.patch(id, values as Partial<Row>, tagIds)
        if (moved) {
          this.m.files.remove(current.faviconPath)
          if (!current.imageCustom) this.m.files.remove(current.imagePath)
          if (/^https?:\/\//i.test(updated.url)) this.meta().schedule(id)
        }
        return updated
      },
      remove: async (id) => repo.softDelete(idArg.parse(id)),
      counts: async (query) => {
        const q = chipCountsQuerySchema
          .extend({ kind: bookmarkListQuerySchema.shape.kind })
          .parse(query ?? {})
        const kind = q.kind ? eq(bookmarks.kind, q.kind) : undefined
        const byStatus = repo.countBy(bookmarks.status, [
          kind,
          eq(bookmarks.reading, true),
          ...this.filters(q)
        ])
        return {
          byStatus,
          byKind: repo.countBy(bookmarks.kind, this.filters(q)),
          reading: Object.values(byStatus).reduce((sum, n) => sum + n, 0)
        }
      },
      createFromUrl: async (input) => {
        const q = bookmarkFromUrlSchema.parse(input)
        const url = normalizeLinkUrl(q.url)
        if (!url)
          throw new UserError('Це не схоже на посилання — потрібна адреса сайту (http або https).')
        const existing = this.findByLink(url)
        if (existing) return { bookmark: existing, existing: true }
        const title = clip(q.title.replace(/\s+/g, ' ').trim() || hostOf(url) || url, MAX.title)
        const created = repo.insert(
          {
            title,
            url,
            kind: q.kind ?? guessBookmarkKind(url),
            description: clip(q.description.replace(/\s+/g, ' ').trim(), BOOKMARK_DESCRIPTION_MAX),
            siteName: clip(q.siteName.trim(), 100) || null,
            notes: q.notes,
            reading: false,
            status: 'queue',
            progress: 0,
            rating: 0
          } as never,
          q.tagIds
        )
        const imageUrl = normalizeLinkUrl(q.imageUrl) ?? undefined
        this.meta().schedule(created.id, { imageUrl })
        return { bookmark: created, existing: false }
      },
      findByUrl: async (url) => this.findByLink(z.string().max(2048).parse(url)),
      markOpened: async (id) => {
        // Not an edit: no updatedAt, no revision.
        this.m.db.orm
          .update(bookmarks)
          .set({ lastOpenedAt: now() })
          .where(and(eq(bookmarks.id, idArg.parse(id)), isNull(bookmarks.deletedAt)))
          .run()
      },
      refreshMeta: async (id) => ({ ok: await this.meta().refresh(idArg.parse(id)) }),
      setImage: async (args) => {
        const { id, source } = z.object({ id: idArg, source: fileSourceSchema }).parse(args)
        const current = repo.rowOrThrow(id)
        const stored = await this.m.files.import(source, { imagesOnly: true })
        const updated = repo.patch(id, { imagePath: stored.path, imageCustom: true })
        this.m.files.remove(current.imagePath)
        return updated
      },
      removeImage: async (id) => {
        const current = repo.rowOrThrow(idArg.parse(id))
        const updated = repo.patch(current.id, { imagePath: null, imageCustom: false })
        this.m.files.remove(current.imagePath)
        // The site's own picture comes back (when the site is read at all).
        if (/^https?:\/\//i.test(current.url)) this.meta().schedule(current.id)
        return updated
      },
      emptyCount: async () => this.emptyStubs().length,
      removeEmpty: async () => {
        // To the trash, not for good: «Кошик» keeps them 30 days. Re-checked here, not trusted from the screen.
        const stubs = this.emptyStubs()
        for (const b of stubs) repo.softDelete(b.id)
        return stubs.length
      }
    }
  }
}
