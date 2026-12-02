/** Portfolio cases and red flags. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, urlSchema, withTagIds, type EntityBase, type WithTags, patchOf } from '../common'

/* ───────────── Portfolio cases ───────────── */

export const caseInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  niche: z.string().max(MAX.label).default(''),
  client: z.string().max(MAX.name).default(''),
  problem: z.string().max(MAX.note).default(''),
  whatDone: z.string().max(MAX.article).default(''),
  result: z.string().max(MAX.note).default(''),
  stack: z.string().max(MAX.line).default(''),
  url: urlSchema.default(''),
  /** Ready-to-paste English text for the platform portfolio. */
  textEn: z.string().max(MAX.letter).default(''),
  projectId: idSchema.nullable().default(null),
  ...withTagIds
})

export const casePatchSchema = patchOf(caseInputSchema)

export type CaseInput = z.input<typeof caseInputSchema>

export type CasePatch = z.input<typeof casePatchSchema>

export interface PortfolioCase extends EntityBase, WithTags {
  title: string
  niche: string
  client: string
  problem: string
  whatDone: string
  result: string
  stack: string
  url: string
  textEn: string
  projectId: string | null
  coverPath: string | null
}

/* ───────────── Red flags ───────────── */

export const redFlagInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  /** How to recognise it in a job post / chat. */
  signs: z.string().max(MAX.note).default(''),
  /** What to do: skip, ask, raise price… */
  action: z.string().max(MAX.note).default(''),
  severity: z.number().int().min(1).max(3).default(2),
  ...withTagIds
})

export const redFlagPatchSchema = patchOf(redFlagInputSchema)

export type RedFlagInput = z.input<typeof redFlagInputSchema>

export type RedFlagPatch = z.input<typeof redFlagPatchSchema>

export interface RedFlag extends EntityBase, WithTags {
  title: string
  signs: string
  action: string
  severity: number
}
