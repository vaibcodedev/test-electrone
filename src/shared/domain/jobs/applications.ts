/** Applications, interview stages and the funnel stats. */

import { z } from 'zod'
import { MAX } from '../limits'
import {
  favoriteFilter,
  idSchema,
  patchOf,
  timestampSchema,
  urlSchema,
  withTagIds,
  type EntityBase,
  type WithTags
} from '../common'
import { CURRENCIES, type Currency } from '../crm'
import type { DailyBoard } from './boards'
import type { InterviewQuestion } from './questions'

/* ───────────── Applications ───────────── */

export const APPLICATION_STATUSES = [
  'saved',
  'applied',
  'replied',
  'test',
  'interview',
  'offer',
  'accepted',
  'rejected',
  'no_reply',
  'withdrawn'
] as const

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

/** Vacancy status as the UI writes it (main: search, pins, trash; renderer: the page). */
export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  saved: 'Збережено',
  applied: 'Надіслано',
  replied: 'Відповіли',
  test: 'Тестове',
  interview: 'Співбесіда',
  offer: 'Офер',
  accepted: 'Прийнято',
  rejected: 'Відмова',
  no_reply: 'Немає відповіді',
  withdrawn: 'Відкликано'
}

export const WORK_FORMATS = ['remote', 'office', 'hybrid'] as const

export type WorkFormat = (typeof WORK_FORMATS)[number]

export const applicationInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX.title),
  companyId: idSchema.nullable().default(null),
  /** Free text when the company card is not created yet. */
  companyName: z.string().max(MAX.name).default(''),
  boardId: idSchema.nullable().default(null),
  url: urlSchema.default(''),
  description: z.string().max(MAX.jobPost).default(''),
  status: z.enum(APPLICATION_STATUSES).default('applied'),
  appliedAt: timestampSchema.nullable().default(null),
  salaryMin: z.number().min(0).max(10_000_000).nullable().default(null),
  salaryMax: z.number().min(0).max(10_000_000).nullable().default(null),
  currency: z.enum(CURRENCIES).default('USD'),
  format: z.enum(WORK_FORMATS).default('remote'),
  location: z.string().max(200).default(''),
  resumeId: idSchema.nullable().default(null),
  templateId: idSchema.nullable().default(null),
  coverLetter: z.string().max(MAX.letter).default(''),
  contact: z.string().max(MAX.line).default(''),
  /** When to follow up if there is no answer. */
  followUpAt: timestampSchema.nullable().default(null),
  notes: z.string().max(MAX.note).default(''),
  ...withTagIds
})

export const applicationPatchSchema = patchOf(applicationInputSchema)

export type ApplicationInput = z.input<typeof applicationInputSchema>

export type ApplicationPatch = z.input<typeof applicationPatchSchema>

export const applicationListQuerySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  boardId: idSchema.optional(),
  companyId: idSchema.optional(),
  resumeId: idSchema.optional(),
  search: z.string().max(200).optional(),
  tagId: idSchema.optional(),
  ...favoriteFilter
})

export type ApplicationListQuery = z.infer<typeof applicationListQuerySchema>

export interface Application extends EntityBase, WithTags {
  title: string
  companyId: string | null
  companyName: string
  boardId: string | null
  url: string
  description: string
  status: ApplicationStatus
  appliedAt: number | null
  salaryMin: number | null
  salaryMax: number | null
  currency: Currency
  format: WorkFormat
  location: string
  resumeId: string | null
  templateId: string | null
  coverLetter: string
  contact: string
  followUpAt: number | null
  notes: string
  repliedAt: number | null
  /** When an offer came: stays after a later «Відмова» (the funnel still counts it). */
  offerAt: number | null
  closedAt: number | null
  /** Resolved display name (company card name or free text). */
  company: string
  /** Next planned stage, if any. */
  nextStage: { id: string; kind: StageKind; at: number | null } | null
  stageCount: number
}

/* ───────────── Stages (interviews & test tasks) ───────────── */

export const STAGE_KINDS = ['screening', 'technical', 'test_task', 'hr', 'final', 'other'] as const

export type StageKind = (typeof STAGE_KINDS)[number]

export const STAGE_STATUSES = ['planned', 'done', 'passed', 'failed', 'cancelled'] as const

export type StageStatus = (typeof STAGE_STATUSES)[number]

export const stageInputSchema = z.object({
  applicationId: idSchema,
  kind: z.enum(STAGE_KINDS).default('screening'),
  title: z.string().max(MAX.title).default(''),
  /** Interview start; for test tasks — when it was received. */
  at: timestampSchema.nullable().default(null),
  durationMin: z
    .number()
    .int()
    .min(0)
    .max(24 * 60)
    .default(60),
  /** Test task deadline. */
  deadlineAt: timestampSchema.nullable().default(null),
  status: z.enum(STAGE_STATUSES).default('planned'),
  /** Call link / address. */
  location: z.string().max(1000).default(''),
  /** How it went, what to improve. */
  notes: z.string().max(MAX.note).default(''),
  /** Interviewer names. */
  interviewers: z.string().max(MAX.line).default('')
})

export const stagePatchSchema = patchOf(stageInputSchema.omit({ applicationId: true }))

export type StageInput = z.input<typeof stageInputSchema>

export type StagePatch = z.input<typeof stagePatchSchema>

export interface Stage {
  id: string
  applicationId: string
  kind: StageKind
  title: string
  at: number | null
  durationMin: number
  deadlineAt: number | null
  status: StageStatus
  location: string
  notes: string
  interviewers: string
  /** Calendar events created for this stage (interview time / test deadline). */
  eventId: string | null
  deadlineEventId: string | null
  createdAt: number
  updatedAt: number
}

export interface StageWithApplication extends Stage {
  applicationTitle: string
  company: string
}

export interface ApplicationDetails extends Application {
  stages: Stage[]
  questions: InterviewQuestion[]
}

/* ───────────── Stats ───────────── */

export interface JobFunnelRow {
  key: string
  label: string
  applied: number
  replied: number
  interview: number
  offer: number
  replyRate: number
  offerRate: number
}

export interface JobStats {
  range: { from: number; to: number }
  totals: JobFunnelRow
  byBoard: JobFunnelRow[]
  byResume: JobFunnelRow[]
  byTemplate: JobFunnelRow[]
  weekly: { week: string; applied: number; replied: number }[]
  avgReplyDays: number | null
  stagesByKind: { kind: StageKind; total: number; passed: number }[]
}

export interface JobsOverview {
  today: DailyBoard[]
  upcoming: StageWithApplication[]
  followUps: Application[]
  activeCount: number
  offers: number
  questionsDue: number
}
