import { eq, sql, type SQL } from 'drizzle-orm'
import type { ClaudeApi, ProblemsApi, LibrariesApi, SnippetsApi } from '@shared/api'
import { chipCountsQuerySchema, type ChipCountsQuery } from '@shared/domain/common'
import { fieldMax } from '@shared/domain/limits'
import { hostOf } from '@shared/url'
import {
  CLAUDE_KIND_LABEL,
  claudeInputSchema,
  claudeListQuerySchema,
  claudePatchSchema,
  type ClaudeInput,
  type ClaudeItem,
  type ClaudeKind,
  type ClaudeListQuery,
  type ClaudePatch
} from '@shared/domain/claude'
import {
  LIBRARY_STATUS_LABEL,
  libraryInputSchema,
  libraryListQuerySchema,
  libraryPatchSchema,
  type Library,
  type LibraryInput,
  type LibraryListQuery,
  type LibraryPatch,
  type LibraryStatus
} from '@shared/domain/libraries'
import {
  snippetInputSchema,
  snippetListQuerySchema,
  snippetPatchSchema,
  type Snippet,
  type SnippetInput,
  type SnippetLanguage,
  type SnippetListQuery,
  type SnippetPatch
} from '@shared/domain/snippets'
import {
  problemInputSchema,
  problemListQuerySchema,
  problemPatchSchema,
  type Problem,
  type ProblemInput,
  type ProblemListQuery,
  type ProblemPatch
} from '@shared/domain/problems'
import {
  bookmarkInputSchema,
  type Bookmark,
  type BookmarkKind,
  type BookmarkStatus
} from '@shared/domain/bookmarks'
import { bookmarks, claudeItems, problems, libraries, notes, snippets } from '../../db/schema'
import { noteInputSchema, type Note } from '@shared/domain/notes'
import { SoftRepository } from '../../core/soft-repository'
import type { EntityDescriptor } from '../../core/registry'
import { idArg, type ModuleContext } from '../context'
import { createCrudApi } from '../crud'
import { BOOKMARK_SYSTEM_FIELDS, bookmarkDraft, readAgainAfterRevert } from './bookmark-rules'
import { BookmarkLinks, NO_LINK_META, type LinkMetaScheduler } from './bookmarks'

type ProblemRow = typeof problems.$inferSelect

/** Entities of the knowledge base and the APIs of the AI base, libraries, snippets and problems. */
export abstract class KnowledgeEntities {
  readonly descriptors: EntityDescriptor[]
  private readonly claudeRepo: SoftRepository<typeof claudeItems.$inferSelect, ClaudeItem>
  private readonly libraryRepo: SoftRepository<typeof libraries.$inferSelect, Library>
  private readonly snippetRepo: SoftRepository<typeof snippets.$inferSelect, Snippet>
  private readonly problemRepo: SoftRepository<ProblemRow, Problem>
  readonly bookmarkRepo: SoftRepository<typeof bookmarks.$inferSelect, Bookmark>
  /** Bookmarks' links: the store of «Підтягувати дані сайтів» (container) and the bookmarks API. */
  readonly bookmarkLinks: BookmarkLinks
  protected readonly noteRepo: SoftRepository<typeof notes.$inferSelect, Note>

  /** `linkMeta` — read lazily: the service is built after the module (it writes through `bookmarkLinks`). */
  constructor(
    protected readonly m: ModuleContext,
    linkMeta: () => LinkMetaScheduler = () => NO_LINK_META
  ) {
    const claude: EntityDescriptor = {
      type: 'claude',
      table: claudeItems,
      draft: { titleField: 'title', contentFields: ['summary', 'content', 'url'] },
      searchDoc: (r) => ({ title: r.title, body: `${r.summary}\n${r.content}` }),
      summary: (r) => ({ title: r.title, subtitle: CLAUDE_KIND_LABEL[r.kind as ClaudeKind] }),
      textField: { column: 'content', max: fieldMax(claudeInputSchema.shape.content) },
      systemFields: ['copyCount']
    }
    const library: EntityDescriptor = {
      type: 'library',
      table: libraries,
      draft: {
        titleField: 'name',
        contentFields: ['purpose', 'notes', 'npmUrl', 'githubUrl', 'docsUrl', 'installCmd']
      },
      searchDoc: (r) => ({ title: r.name, body: `${r.purpose}\n${r.installCmd}\n${r.notes}` }),
      summary: (r) => ({
        title: r.name,
        subtitle: r.purpose || LIBRARY_STATUS_LABEL[r.status as LibraryStatus]
      })
    }
    const snippet: EntityDescriptor = {
      type: 'snippet',
      table: snippets,
      draft: { titleField: 'title', contentFields: ['description', 'code'] },
      searchDoc: (r) => ({ title: r.title, body: `${r.description}\n${r.code}` }),
      summary: (r) => ({ title: r.title, subtitle: r.language }),
      textField: { column: 'description', max: fieldMax(snippetInputSchema.shape.description) },
      systemFields: ['copyCount']
    }
    const problem: EntityDescriptor = {
      type: 'fix',
      table: problems,
      draft: { titleField: 'title', contentFields: ['errorText', 'cause', 'solution', 'context'] },
      searchDoc: (r) => ({
        title: r.title,
        body: `${r.errorText}\n${r.cause}\n${r.solution}\n${r.context}`
      }),
      summary: (r) => ({ title: r.title, subtitle: r.context || undefined })
    }
    const bookmark: EntityDescriptor = {
      type: 'bookmark',
      table: bookmarks,
      draft: bookmarkDraft(() => m.db.orm),
      // The description is the person's data (a site's words they kept): searchable and seen by the AI like notes.
      searchDoc: (r) => ({
        title: r.title,
        body: `${r.url}\n${r.description}\n${r.notes}`,
        indexOnly: r.siteName ?? ''
      }),
      summary: (r) => ({ title: r.title, subtitle: hostOf(r.url) }),
      textField: { column: 'notes', max: fieldMax(bookmarkInputSchema.shape.notes) },
      systemFields: BOOKMARK_SYSTEM_FIELDS,
      onPurge: (r) => {
        m.files.remove(r.faviconPath as string | null)
        m.files.remove(r.imagePath as string | null)
      },
      // «Скасувати» brought an older address or the fallback title back: the site is read again.
      afterRevert: (r, before) => {
        if (readAgainAfterRevert(r, before)) linkMeta().schedule(String(r.id))
      }
    }
    const note: EntityDescriptor = {
      type: 'note',
      table: notes,
      draft: { titleField: 'title', contentFields: ['body'] },
      searchDoc: (r) => ({ title: r.title, body: `${r.folder}\n${r.body}` }),
      summary: (r) => ({ title: r.title, subtitle: r.folder || undefined }),
      textField: { column: 'body', max: fieldMax(noteInputSchema.shape.body) }
    }
    this.descriptors = [claude, library, snippet, problem, bookmark, note]
    this.noteRepo = new SoftRepository(m.repo, note, (r, tags) => ({ ...r, tags }))

    this.claudeRepo = new SoftRepository(m.repo, claude, (r, tags) => ({
      ...r,
      kind: r.kind as ClaudeKind,
      tags
    }))
    this.libraryRepo = new SoftRepository(m.repo, library, (r, tags) => ({
      ...r,
      status: r.status as LibraryStatus,
      tags
    }))
    this.snippetRepo = new SoftRepository(m.repo, snippet, (r, tags) => ({
      ...r,
      language: r.language as SnippetLanguage,
      tags
    }))
    this.problemRepo = new SoftRepository(m.repo, problem, (r, tags) => ({ ...r, tags }))
    this.bookmarkRepo = new SoftRepository(m.repo, bookmark, (r, tags) => ({
      ...r,
      kind: r.kind as BookmarkKind,
      status: r.status as BookmarkStatus,
      tags
    }))
    this.bookmarkLinks = new BookmarkLinks(m, this.bookmarkRepo, linkMeta)
  }

  claudeApi(): ClaudeApi {
    const repo = this.claudeRepo
    const filters = (q: ChipCountsQuery): (SQL | undefined)[] => [
      repo.hasTag(q.tagId),
      repo.onlyFavorites(q.favorite),
      repo.matches(q.search, [claudeItems.title, claudeItems.summary, claudeItems.content])
    ]
    return {
      ...createCrudApi<
        typeof claudeItems.$inferSelect,
        ClaudeItem,
        ClaudeInput,
        ClaudePatch,
        ClaudeListQuery
      >({
        repo,
        input: claudeInputSchema,
        patch: claudePatchSchema,
        query: claudeListQuerySchema,
        where: (q) => [q.kind ? eq(claudeItems.kind, q.kind) : undefined, ...filters(q)],
        orderBy: [sql`${claudeItems.works} DESC`, sql`${claudeItems.updatedAt} DESC`]
      }),
      counts: async (query) =>
        repo.countBy(claudeItems.kind, filters(chipCountsQuerySchema.parse(query ?? {}))),
      markCopied: async (id) => {
        this.m.db.orm
          .update(claudeItems)
          .set({ copyCount: sql`${claudeItems.copyCount} + 1` })
          .where(eq(claudeItems.id, idArg.parse(id)))
          .run()
      }
    }
  }

  librariesApi(): LibrariesApi {
    const repo = this.libraryRepo
    const filters = (q: ChipCountsQuery): (SQL | undefined)[] => [
      repo.hasTag(q.tagId),
      repo.onlyFavorites(q.favorite),
      repo.matches(q.search, [libraries.name, libraries.purpose, libraries.notes])
    ]
    return {
      ...createCrudApi<
        typeof libraries.$inferSelect,
        Library,
        LibraryInput,
        LibraryPatch,
        LibraryListQuery
      >({
        repo,
        input: libraryInputSchema,
        patch: libraryPatchSchema,
        query: libraryListQuerySchema,
        where: (q) => [q.status ? eq(libraries.status, q.status) : undefined, ...filters(q)],
        orderBy: [sql`ulower(${libraries.name}) ASC`]
      }),
      counts: async (query) =>
        repo.countBy(libraries.status, filters(chipCountsQuerySchema.parse(query ?? {})))
    }
  }

  snippetsApi(): SnippetsApi {
    const repo = this.snippetRepo
    const filters = (q: ChipCountsQuery): (SQL | undefined)[] => [
      repo.hasTag(q.tagId),
      repo.onlyFavorites(q.favorite),
      repo.matches(q.search, [snippets.title, snippets.description, snippets.code])
    ]
    return {
      ...createCrudApi<
        typeof snippets.$inferSelect,
        Snippet,
        SnippetInput,
        SnippetPatch,
        SnippetListQuery
      >({
        repo,
        input: snippetInputSchema,
        patch: snippetPatchSchema,
        query: snippetListQuerySchema,
        where: (q) => [q.language ? eq(snippets.language, q.language) : undefined, ...filters(q)]
      }),
      counts: async (query) =>
        repo.countBy(snippets.language, filters(chipCountsQuerySchema.parse(query ?? {}))),
      markCopied: async (id) => {
        this.m.db.orm
          .update(snippets)
          .set({ copyCount: sql`${snippets.copyCount} + 1` })
          .where(eq(snippets.id, idArg.parse(id)))
          .run()
      }
    }
  }

  problemsApi(): ProblemsApi {
    const repo = this.problemRepo
    const t = problems
    const filters = (q: ChipCountsQuery): (SQL | undefined)[] => [
      repo.hasTag(q.tagId),
      repo.onlyFavorites(q.favorite),
      repo.matches(q.search, [t.title, t.errorText, t.solution, t.context])
    ]
    return {
      ...createCrudApi<ProblemRow, Problem, ProblemInput, ProblemPatch, ProblemListQuery>({
        repo,
        input: problemInputSchema,
        patch: problemPatchSchema,
        query: problemListQuerySchema,
        where: (q) => [
          q.resolved === undefined ? undefined : eq(t.resolved, q.resolved),
          ...filters(q)
        ]
      }),
      counts: async (query) => {
        const by = repo.countBy(t.resolved, filters(chipCountsQuerySchema.parse(query ?? {})))
        return { open: by['false'] ?? 0, resolved: by['true'] ?? 0 }
      }
    }
  }
}
