/** Interview question bank. */

import { z } from 'zod'
import { MAX } from '../limits'
import {
  favoriteFilter,
  idSchema,
  patchOf,
  withTagIds,
  type EntityBase,
  type WithTags
} from '../common'

/* ───────────── Interview question bank ───────────── */

export const QUESTION_CATEGORIES = [
  'technical',
  'behavioral',
  'company',
  'salary',
  'other'
] as const

export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number]

/** Main split shown in the UI: technical vs everything else (stored categories stay as they are). */
export const QUESTION_GROUPS = ['technical', 'nontechnical'] as const

export type QuestionGroup = (typeof QUESTION_GROUPS)[number]

export const NON_TECH_CATEGORIES = [
  'behavioral',
  'company',
  'salary',
  'other'
] as const satisfies readonly QuestionCategory[]

export const groupOf = (c: QuestionCategory): QuestionGroup =>
  c === 'technical' ? 'technical' : 'nontechnical'

export const questionInputSchema = z.object({
  category: z.enum(QUESTION_CATEGORIES).default('technical'),
  /** Topic inside the category: React, JS, System design, "О себе"… */
  topic: z.string().trim().max(MAX.label).default(''),
  question: z.string().trim().min(1).max(MAX.short),
  /** My best answer (markdown). */
  answer: z.string().max(MAX.article).default(''),
  /** Language of the answer, for English interviews. */
  lang: z.enum(['ru', 'uk', 'en']).default('uk'),
  difficulty: z.number().int().min(1).max(3).default(2),
  /** Where it was asked (optional). */
  companyId: idSchema.nullable().default(null),
  applicationId: idSchema.nullable().default(null),
  ...withTagIds
})

export const questionPatchSchema = patchOf(questionInputSchema)

export type QuestionInput = z.input<typeof questionInputSchema>

export type QuestionPatch = z.input<typeof questionPatchSchema>

export const questionListQuerySchema = z.object({
  category: z.enum(QUESTION_CATEGORIES).optional(),
  group: z.enum(QUESTION_GROUPS).optional(),
  topic: z.string().max(100).optional(),
  companyId: idSchema.optional(),
  applicationId: idSchema.optional(),
  search: z.string().max(200).optional(),
  tagId: idSchema.optional(),
  ...favoriteFilter
})

export type QuestionListQuery = z.infer<typeof questionListQuerySchema>

export interface InterviewQuestion extends EntityBase, WithTags {
  category: QuestionCategory
  topic: string
  question: string
  answer: string
  lang: 'ru' | 'uk' | 'en'
  difficulty: number
  companyId: string | null
  applicationId: string | null
  /** SM-2 practice state (same algorithm as English). */
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  dueAt: number
  lastReviewedAt: number | null
}

export const questionReviewSchema = z.object({
  id: idSchema,
  grade: z.number().int().min(0).max(3),
  /** Practice beyond the due queue: may bring a question back sooner, never pushes it later. */
  extra: z.boolean().optional()
})
