import { z } from 'zod'
import { MAX } from './limits'
import { hostOf } from '../url'
import {
  favoriteFilter,
  idSchema,
  urlSchema,
  withTagIds,
  type EntityBase,
  type WithTags,
  patchOf
} from './common'

export const BOOKMARK_KINDS = ['article', 'video', 'course', 'docs', 'repo', 'other'] as const
export type BookmarkKind = (typeof BOOKMARK_KINDS)[number]
export const BOOKMARK_STATUSES = ['queue', 'in_progress', 'done', 'dropped'] as const
export type BookmarkStatus = (typeof BOOKMARK_STATUSES)[number]
/** «Нові», «Назва», «Нещодавно відкриті». */
export const BOOKMARK_SORTS = ['new', 'title', 'opened'] as const
export type BookmarkSort = (typeof BOOKMARK_SORTS)[number]

/** What a site says about itself (og:description): a paragraph, not an article. */
export const BOOKMARK_DESCRIPTION_MAX = MAX.short

export const bookmarkInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  url: urlSchema.default(''),
  kind: z.enum(BOOKMARK_KINDS).default('article'),
  description: z.string().max(BOOKMARK_DESCRIPTION_MAX).default(''),
  /** «У читанні»: status, progress and rating count only for these. */
  reading: z.boolean().default(false),
  status: z.enum(BOOKMARK_STATUSES).default('queue'),
  progress: z.number().int().min(0).max(100).default(0),
  rating: z.number().int().min(0).max(5).default(0),
  notes: z.string().max(MAX.note).default(''),
  ...withTagIds
})
export const bookmarkPatchSchema = patchOf(bookmarkInputSchema)
export type BookmarkInput = z.input<typeof bookmarkInputSchema>
export type BookmarkPatch = z.input<typeof bookmarkPatchSchema>

export const bookmarkListQuerySchema = z.object({
  kind: z.enum(BOOKMARK_KINDS).optional(),
  status: z.enum(BOOKMARK_STATUSES).optional(),
  /** true — only «У читанні» (a status filter implies it). */
  reading: z.boolean().optional(),
  sort: z.enum(BOOKMARK_SORTS).optional(),
  search: z.string().max(200).optional(),
  tagId: idSchema.optional(),
  ...favoriteFilter
})
export type BookmarkListQuery = z.infer<typeof bookmarkListQuerySchema>

/**
 * A link pasted into «Вставте посилання…», the global quick add or the extension. `title` / `description` /
 * `siteName` / `imageUrl` — what the page itself said (the extension reads it), used until the site is read.
 */
export const bookmarkFromUrlSchema = z.object({
  url: urlSchema.min(1),
  title: z.string().max(500).default(''),
  description: z.string().max(10_000).default(''),
  siteName: z.string().max(500).default(''),
  imageUrl: urlSchema.default(''),
  kind: z.enum(BOOKMARK_KINDS).optional(),
  notes: z.string().max(MAX.note).default(''),
  ...withTagIds
})
export type BookmarkFromUrl = z.input<typeof bookmarkFromUrlSchema>

/** `existing` — the link was saved already: nothing was created, `bookmark` is the saved one. */
export interface BookmarkFromUrlResult {
  bookmark: Bookmark
  existing: boolean
}

export interface Bookmark extends EntityBase, WithTags {
  title: string
  url: string
  kind: BookmarkKind
  description: string
  siteName: string | null
  faviconPath: string | null
  imagePath: string | null
  /** The picture was chosen by the person: reading the site again keeps it. */
  imageCustom: boolean
  reading: boolean
  status: BookmarkStatus
  progress: number
  rating: number
  notes: string
  finishedAt: number | null
  lastOpenedAt: number | null
  metaFetchedAt: number | null
}

/** The kind a link most likely is (the popup sends its own pick; old popups and pasted links use this). */
export function guessBookmarkKind(url: string): BookmarkKind {
  const host = hostOf(url) ?? ''
  let path = ''
  try {
    path = new URL(url).pathname
  } catch {
    /* no path to look at */
  }
  if (/youtube\.com|youtu\.be|vimeo\.com/.test(host)) return 'video'
  if (/github\.com/.test(host)) return 'repo'
  if (/udemy|coursera|egghead|frontendmasters/.test(host)) return 'course'
  if (/^(docs|developer)\./.test(host) || /^\/(docs|reference|api)(\/|$)/.test(path)) return 'docs'
  return 'article'
}
