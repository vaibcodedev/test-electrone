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

export const problemInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  errorText: z.string().max(MAX.article).default(''),
  cause: z.string().max(MAX.note).default(''),
  solution: z.string().max(MAX.article).default(''),
  /** Stack/area, e.g. "Hydrogen", "Vite", "Electron". */
  context: z.string().max(300).default(''),
  resolved: z.boolean().default(true),
  projectId: idSchema.nullable().default(null),
  ...withTagIds
})
export const problemPatchSchema = patchOf(problemInputSchema)
export type ProblemInput = z.input<typeof problemInputSchema>
export type ProblemPatch = z.input<typeof problemPatchSchema>

export const problemListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  tagId: idSchema.optional(),
  resolved: z.boolean().optional(),
  ...favoriteFilter
})
export type ProblemListQuery = z.infer<typeof problemListQuerySchema>

export interface Problem extends EntityBase, WithTags {
  title: string
  errorText: string
  cause: string
  solution: string
  context: string
  resolved: boolean
  projectId: string | null
}
