import { z } from 'zod'
import { MAX } from './limits'
import {
  favoriteFilter,
  idSchema,
  withTagIds,
  type EntityBase,
  type WithTags,
  patchOf
} from './common'

/** General notes (everything that is not Claude-specific). `folder` is an optional free-text group. */
export const noteInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  body: z.string().max(MAX.document).default(''),
  folder: z.string().trim().max(MAX.label).default(''),
  ...withTagIds
})
export const notePatchSchema = patchOf(noteInputSchema)
export type NoteInput = z.input<typeof noteInputSchema>
export type NotePatch = z.input<typeof notePatchSchema>

export const noteListQuerySchema = z.object({
  folder: z.string().max(100).optional(),
  search: z.string().max(200).optional(),
  tagId: idSchema.optional(),
  ...favoriteFilter
})
export type NoteListQuery = z.infer<typeof noteListQuerySchema>

export interface Note extends EntityBase, WithTags {
  title: string
  body: string
  folder: string
}
