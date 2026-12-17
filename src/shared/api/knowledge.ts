/** Knowledge base: AI base, libraries, components, gallery, snippets, problems, bookmarks, English. */

import type { ChipCountsQuery } from '../domain/common'
import type {
  ClaudeInput,
  ClaudeItem,
  ClaudeKind,
  ClaudeListQuery,
  ClaudePatch
} from '../domain/claude'
import type {
  Library,
  LibraryInput,
  LibraryListQuery,
  LibraryPatch,
  LibraryStatus
} from '../domain/libraries'
import type {
  ComponentInput,
  ComponentListQuery,
  ComponentPatch,
  UiComponent
} from '../domain/components'
import type {
  Design,
  DesignCountsQuery,
  DesignInput,
  DesignKind,
  DesignListQuery,
  DesignPatch,
  FileSource,
  Moodboard,
  MoodboardDetails,
  MoodboardInput,
  MoodboardListQuery,
  MoodboardPatch
} from '../domain/designs'
import type {
  Snippet,
  SnippetInput,
  SnippetLanguage,
  SnippetListQuery,
  SnippetPatch
} from '../domain/snippets'
import type { Problem, ProblemInput, ProblemListQuery, ProblemPatch } from '../domain/problems'
import type {
  Bookmark,
  BookmarkFromUrl,
  BookmarkFromUrlResult,
  BookmarkInput,
  BookmarkKind,
  BookmarkListQuery,
  BookmarkPatch,
  BookmarkStatus
} from '../domain/bookmarks'
import type {
  EnglishStats,
  WordImportInput,
  WordImportResult,
  ReviewGrade,
  Word,
  WordInput,
  WordListQuery,
  WordPatch
} from '../domain/english'
import type { ChipCounts, CrudApi } from './common'

export interface ClaudeApi extends CrudApi<ClaudeItem, ClaudeInput, ClaudePatch, ClaudeListQuery> {
  markCopied(id: string): Promise<void>
  counts(query?: ChipCountsQuery): Promise<ChipCounts<ClaudeKind>>
}

export interface LibrariesApi extends CrudApi<
  Library,
  LibraryInput,
  LibraryPatch,
  LibraryListQuery
> {
  counts(query?: ChipCountsQuery): Promise<ChipCounts<LibraryStatus>>
}

export interface ComponentsApi extends CrudApi<
  UiComponent,
  ComponentInput,
  ComponentPatch,
  ComponentListQuery
> {
  setCover(args: { id: string; source: FileSource }): Promise<UiComponent>
  removeCover(id: string): Promise<UiComponent>
}

export interface DesignsApi extends CrudApi<Design, DesignInput, DesignPatch, DesignListQuery> {
  /** Imports an image and creates a design from it. */
  importImage(args: { source: FileSource; input?: DesignInput }): Promise<Design>
  replaceImage(args: { id: string; source: FileSource }): Promise<Design>
  /** All distinct colors used across designs (for the color filter). */
  palette(): Promise<string[]>
  /**
   * Stores the palette extracted from the image (background fill-in): without updatedAt and a revision,
   * so the gallery sorted by «Змінено» doesn't reshuffle while you look at it.
   */
  setColors(args: { id: string; colors: string[] }): Promise<void>
  /** Live designs per kind under the same search, tag, colour and moodboard as `list` (kind chips). */
  counts(query?: DesignCountsQuery): Promise<ChipCounts<DesignKind>>
}

/**
 * Favourites first, then boards with designs, then empty ones. `designId`: each moodboard also says whether
 * that design is in it (`contains`, the «У добірку» picker); `search` — title and description.
 */
export interface MoodboardsApi extends CrudApi<
  Moodboard,
  MoodboardInput,
  MoodboardPatch,
  Omit<MoodboardListQuery, 'limit' | 'offset'>
> {
  /** Live moodboards (the «Добірки N» counter over the gallery). */
  count(): Promise<number>
  details(id: string): Promise<MoodboardDetails | null>
  addDesigns(args: { moodboardId: string; designIds: string[] }): Promise<void>
  removeDesign(args: { moodboardId: string; designId: string }): Promise<void>
  reorder(args: { moodboardId: string; designIds: string[] }): Promise<void>
}

export interface SnippetsApi extends CrudApi<
  Snippet,
  SnippetInput,
  SnippetPatch,
  SnippetListQuery
> {
  markCopied(id: string): Promise<void>
  counts(query?: ChipCountsQuery): Promise<ChipCounts<SnippetLanguage>>
}

/** A snippet or a Claude prompt in «Часто копіюю» (no code or prompt text: fetch it with `get` to copy). */
export interface CopiedItem {
  type: 'snippet' | 'claude'
  id: string
  title: string
  sub: string
  count: number
}

export interface KnowledgeApi {
  /** Snippets and prompts copied at least once, most copied first (limit ≤ 20, default 7). */
  mostCopied(limit?: number): Promise<CopiedItem[]>
}

export interface ProblemsApi extends CrudApi<
  Problem,
  ProblemInput,
  ProblemPatch,
  ProblemListQuery
> {
  counts(query?: ChipCountsQuery): Promise<{ open: number; resolved: number }>
}

export interface BookmarksApi extends CrudApi<
  Bookmark,
  BookmarkInput,
  BookmarkPatch,
  BookmarkListQuery
> {
  /**
   * `byStatus` — bookmarks «У читанні» within the chosen kind (the status chips), `reading` — all of them under the
   * same filters, `byKind` over all kinds.
   */
  counts(query?: ChipCountsQuery & { kind?: BookmarkKind }): Promise<{
    byStatus: ChipCounts<BookmarkStatus>
    byKind: ChipCounts<BookmarkKind>
    reading: number
  }>
  /**
   * A pasted link: http(s) only, tracking parameters dropped. Saved already (the same page) — nothing is created,
   * `existing` says so. The site's data is read in the background when «Підтягувати дані сайтів» is on.
   */
  createFromUrl(input: BookmarkFromUrl): Promise<BookmarkFromUrlResult>
  /** The live bookmark of the same page (duplicates: http/https, «www.», a trailing slash don't count). */
  findByUrl(url: string): Promise<Bookmark | null>
  /** «Відкрити сайт» was used: «Нещодавно відкриті». */
  markOpened(id: string): Promise<void>
  /** «Оновити дані сайту»: reads the site now; false — it could not be read (the reason is in the log). */
  refreshMeta(id: string): Promise<{ ok: boolean }>
  /**
   * «Оновити іконки»: reads the sites of bookmarks without an icon now (up to 50, the longest unchecked first).
   * `found` of `checked` got one; `more` — there are more than one press reads. Off in Settings — an error.
   */
  refreshIcons(): Promise<{ found: number; checked: number; more: boolean }>
  /** A picture chosen by the person (stored in <data>/files): «Оновити дані сайту» never replaces it. */
  setImage(args: { id: string; source: FileSource }): Promise<Bookmark>
  /** Drops the chosen picture; the site's own is read again. */
  removeImage(id: string): Promise<Bookmark>
  /** Empty «Без посилання» stubs (no address, text, tags or marks; default title). */
  emptyCount(): Promise<number>
  /** Moves the empty stubs to the trash; returns how many. Only what `emptyCount` counts. */
  removeEmpty(): Promise<number>
}

export interface EnglishApi extends CrudApi<Word, WordInput, WordPatch, WordListQuery> {
  /** Today's session: due reviews (up to the daily cap), then new entries up to what is left of the goal. */
  queue(limit?: number): Promise<Word[]>
  /** New entries beyond today's goal, oldest first — «Ще N нових» after the goal is reached. */
  moreNew(limit?: number): Promise<Word[]>
  /** Rows from a CSV / TSV / Anki file: duplicates and invalid rows are skipped; `dryRun` only counts. */
  importWords(input: WordImportInput): Promise<WordImportResult>
  /** Words not due yet, hardest and soonest first — for practice beyond the daily norm. */
  practiceExtra(limit?: number): Promise<Word[]>
  review(args: { id: string; grade: ReviewGrade; extra?: boolean }): Promise<Word>
  stats(): Promise<EnglishStats>
}
