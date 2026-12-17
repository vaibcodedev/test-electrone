/** Companies and resume versions. */

import { z } from 'zod'
import { MAX } from '../limits'
import { patchOf, urlSchema, withTagIds, type EntityBase, type WithTags } from '../common'

/* ───────────── Companies ───────────── */

/** Company size as LinkedIn groups it (people), stored as these short strings. */
export const COMPANY_SIZES = [
  '1–10',
  '11–50',
  '51–200',
  '201–500',
  '501–1000',
  '1001–5000',
  '5000+'
] as const

export type CompanySize = (typeof COMPANY_SIZES)[number]

export const COMPANY_SIZE_LABEL: Record<CompanySize, string> = {
  '1–10': '1–10 людей',
  '11–50': '11–50 людей',
  '51–200': '51–200 людей',
  '201–500': '201–500 людей',
  '501–1000': '501–1 000 людей',
  '1001–5000': '1 001–5 000 людей',
  '5000+': 'Понад 5 000'
}

/**
 * The bucket an old free-text size means («51-200», «51–200 людей», «5000+») or null when it matches none (DOU's
 * «201–800» stays as it was written).
 */
export function companySizeOf(text: string): CompanySize | null {
  const t = text
    .toLowerCase()
    .replace(/(людей|осіб|співробітників|спеціалістів|people|employees)/g, '')
    .replace(/[\s\u00a0]/g, '')
    .replace(/[-—]/g, '–')
  if (t === '5000+' || t === '5001+' || t === '10001+') return '5000+'
  return (COMPANY_SIZES as readonly string[]).includes(t) ? (t as CompanySize) : null
}

export const companyInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX.name),
  website: urlSchema.default(''),
  /** DOU / Glassdoor / other reviews page. */
  reviewsUrl: urlSchema.default(''),
  stack: z.string().max(MAX.line).default(''),
  /**
   * One of COMPANY_SIZES or ''. A size no bucket matches — an old free text («201–800» from DOU) copied through
   * «Скопіювати як JSON» → import — is kept as written on create and shown as it was (BucketField); an edit
   * replaces it with a bucket only (companyPatchSchema).
   */
  size: z.string().trim().max(MAX.label).default(''),
  location: z.string().max(200).default(''),
  contacts: z.string().max(MAX.short).default(''),
  notes: z.string().max(MAX.note).default(''),
  /** Own impression 0–5. */
  rating: z.number().int().min(0).max(5).default(0),
  ...withTagIds
})

export const companyPatchSchema = patchOf(
  companyInputSchema.extend({ size: z.union([z.enum(COMPANY_SIZES), z.literal('')]) })
)

export type CompanyInput = z.input<typeof companyInputSchema>

export type CompanyPatch = z.input<typeof companyPatchSchema>

export interface Company extends EntityBase, WithTags {
  name: string
  website: string
  reviewsUrl: string
  stack: string
  size: string
  location: string
  contacts: string
  notes: string
  rating: number
  applicationCount: number
  activeCount: number
}

/* ───────────── Resumes ───────────── */

export const resumeInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  /** What changed compared to the previous version. */
  changes: z.string().max(MAX.note).default(''),
  isCurrent: z.boolean().default(false)
})

export const resumePatchSchema = patchOf(resumeInputSchema)

export type ResumeInput = z.input<typeof resumeInputSchema>

export type ResumePatch = z.input<typeof resumePatchSchema>

export interface Resume {
  id: string
  title: string
  changes: string
  isCurrent: boolean
  /** Relative path in the files folder. */
  filePath: string | null
  fileName: string
  mime: string
  size: number
  createdAt: number
  updatedAt: number
  /** Boards where this version is uploaded, with the date. */
  boards: { boardId: string; uploadedAt: number }[]
  sent: number
  replied: number
  replyRate: number
}
