/** Goals and statistics. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, timestampSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'

/* ───────────── Goals ───────────── */

export const GOAL_METRICS = [
  'net_income',
  'proposals',
  'replies',
  'contracts',
  'reply_rate',
  'hire_rate'
] as const

export type GoalMetric = (typeof GOAL_METRICS)[number]

export const GOAL_PERIODS = ['week', 'month'] as const

export type GoalPeriod = (typeof GOAL_PERIODS)[number]

export const goalInputSchema = z.object({
  title: z.string().trim().max(MAX.title).default(''),
  metric: z.enum(GOAL_METRICS),
  period: z.enum(GOAL_PERIODS).default('month'),
  target: z.number().min(0).max(100_000_000),
  /** null = all platforms. */
  platformId: idSchema.nullable().default(null),
  /** «Чистий дохід» counts only payments in this currency (never converted); other metrics ignore it. */
  currency: z.enum(CURRENCIES).default('USD'),
  active: z.boolean().default(true)
})

export const goalPatchSchema = patchOf(goalInputSchema)

export type GoalInput = z.input<typeof goalInputSchema>

export type GoalPatch = z.input<typeof goalPatchSchema>

export interface Goal {
  id: string
  title: string
  metric: GoalMetric
  period: GoalPeriod
  target: number
  platformId: string | null
  currency: Currency
  active: boolean
  createdAt: number
}

/** `currency` (the goal's own) is what `current` / `target` of «Чистий дохід» are in; other metrics ignore it. */
export interface GoalProgress extends Goal {
  current: number
  /** 0..1 */
  ratio: number
  periodStart: number
  periodEnd: number
}

/* ───────────── Statistics ───────────── */

export interface FunnelRow {
  key: string
  label: string
  sent: number
  replied: number
  interview: number
  hired: number
  replyRate: number
  hireRate: number
  credits: number
}

export interface FreelanceStats {
  range: { from: number; to: number }
  totals: FunnelRow
  byNiche: FunnelRow[]
  byTemplate: FunnelRow[]
  byPlatform: FunnelRow[]
  /** Proposals sent per week for the range. */
  weekly: { week: string; sent: number; replied: number; hired: number }[]
  avgReplyHours: number | null
}

export const statsQuerySchema = z.object({
  platformId: idSchema.optional(),
  from: timestampSchema.optional(),
  to: timestampSchema.optional()
})

export type StatsQuery = z.infer<typeof statsQuerySchema>

/** Turns a won proposal into a CRM client + contract (project). */
export const hireSchema = z.object({
  proposalId: idSchema,
  /** Existing client or create a new one from proposal data. */
  clientId: idSchema.nullable().default(null),
  title: z.string().trim().min(1).max(MAX.title),
  billing: z.enum(['fixed', 'hourly']).default('fixed'),
  amount: z.number().min(0).max(100_000_000),
  feePercent: z.number().min(0).max(100)
})

export type HireInput = z.input<typeof hireSchema>
