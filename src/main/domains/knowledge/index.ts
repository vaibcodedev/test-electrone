/**
 * Text-first knowledge modules: Claude notes, JS libraries, snippets, errors & fixes, bookmarks.
 * Each is a descriptor + repository + declarative CRUD API.
 */

import { and, desc, eq, gt, isNull, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import type { BookmarksApi, CopiedItem, KnowledgeApi, NotesApi } from '@shared/api'
import { chipCountsQuerySchema, type ChipCountsQuery } from '@shared/domain/common'
import { CLAUDE_KIND_LABEL } from '@shared/domain/claude'
import {
  bookmarkInputSchema,
  bookmarkListQuerySchema,
  bookmarkPatchSchema,
  type Bookmark,
  type BookmarkInput,
  type BookmarkListQuery,
  type BookmarkPatch
} from '@shared/domain/bookmarks'
import { bookmarks, claudeItems, notes, snippets } from '../../db/schema'
import {
  noteInputSchema,
  noteListQuerySchema,
  notePatchSchema,
  type Note,
  type NoteInput,
  type NoteListQuery,
  type NotePatch
} from '@shared/domain/notes'
import { now } from '../../core/util'
import { createCrudApi } from '../crud'
import { KnowledgeEntities } from './entities'

export class KnowledgeModule extends KnowledgeEntities {
  notesApi(): NotesApi {
    const repo = this.noteRepo
    return {
      ...createCrudApi<typeof notes.$inferSelect, Note, NoteInput, NotePatch, NoteListQuery>({
        repo,
        input: noteInputSchema,
        patch: notePatchSchema,
        query: noteListQuerySchema,
        where: (q) => [
          q.folder !== undefined ? eq(notes.folder, q.folder) : undefined,
          repo.hasTag(q.tagId),
          repo.onlyFavorites(q.favorite),
          repo.matches(q.search, [notes.title, notes.body])
        ]
      }),
      folders: async () =>
        this.m.db.orm
          .selectDistinct({ folder: notes.folder })
          .from(notes)
          .where(and(isNull(notes.deletedAt), sql`${notes.folder} != ''`))
          .all()
          .map((r) => r.folder)
          .sort((a, b) => a.localeCompare(b, 'uk')),
      folderCounts: async (query) => {
        const q = chipCountsQuerySchema.parse(query ?? {})
        const where = [
          repo.hasTag(q.tagId),
          repo.onlyFavorites(q.favorite),
          repo.matches(q.search, [notes.title, notes.body])
        ]
        return Object.entries(repo.countBy(notes.folder, where))
          .map(([folder, count]) => ({ folder, count }))
          .sort((a, b) => a.folder.localeCompare(b.folder, 'uk'))
      }
    }
  }

  bookmarksApi(): BookmarksApi {
    const repo = this.bookmarkRepo
    const filters = (q: ChipCountsQuery): (SQL | undefined)[] => [
      repo.hasTag(q.tagId),
      repo.onlyFavorites(q.favorite),
      repo.matches(q.search, [bookmarks.title, bookmarks.url, bookmarks.notes])
    ]
    return {
      ...createCrudApi<
        typeof bookmarks.$inferSelect,
        Bookmark,
        BookmarkInput,
        BookmarkPatch,
        BookmarkListQuery
      >({
        repo,
        input: bookmarkInputSchema,
        patch: bookmarkPatchSchema,
        query: bookmarkListQuerySchema,
        where: (q) => [
          q.kind ? eq(bookmarks.kind, q.kind) : undefined,
          q.status ? eq(bookmarks.status, q.status) : undefined,
          ...filters(q)
        ],
        beforeWrite: (data, current) => {
          if (data.status === undefined) return data
          const wasDone = current?.status === 'done'
          if (data.status === 'done' && !wasDone)
            return { ...data, finishedAt: now(), progress: 100 }
          if (data.status !== 'done' && wasDone) return { ...data, finishedAt: null }
          return data
        }
      }),
      counts: async (query) => {
        const q = chipCountsQuerySchema
          .extend({ kind: bookmarkListQuerySchema.shape.kind })
          .parse(query ?? {})
        return {
          byStatus: repo.countBy(bookmarks.status, [
            q.kind ? eq(bookmarks.kind, q.kind) : undefined,
            ...filters(q)
          ]),
          byKind: repo.countBy(bookmarks.kind, filters(q))
        }
      }
    }
  }

  /** «Часто копіюю»: copy counters of snippets and prompts, without their code and text. */
  knowledgeApi(): KnowledgeApi {
    return {
      mostCopied: async (limit) => {
        const n = z.number().int().min(1).max(20).optional().parse(limit) ?? 7
        const db = this.m.db.orm
        const top: CopiedItem[] = [
          ...db
            .select({
              id: snippets.id,
              title: snippets.title,
              sub: snippets.language,
              count: snippets.copyCount
            })
            .from(snippets)
            .where(and(isNull(snippets.deletedAt), gt(snippets.copyCount, 0)))
            .orderBy(desc(snippets.copyCount))
            .limit(n)
            .all()
            .map((r) => ({ ...r, type: 'snippet' as const })),
          ...db
            .select({ id: claudeItems.id, title: claudeItems.title, count: claudeItems.copyCount })
            .from(claudeItems)
            .where(
              and(
                isNull(claudeItems.deletedAt),
                eq(claudeItems.kind, 'prompt'),
                gt(claudeItems.copyCount, 0)
              )
            )
            .orderBy(desc(claudeItems.copyCount))
            .limit(n)
            .all()
            .map((r) => ({ ...r, type: 'claude' as const, sub: CLAUDE_KIND_LABEL.prompt }))
        ]
        return top.sort((a, b) => b.count - a.count).slice(0, n)
      }
    }
  }
}
