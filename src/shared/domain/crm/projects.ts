/** Projects and the list queries of the CRM pages. */

import { z } from 'zod'
import { MAX } from '../limits'
import {
  idSchema,
  timestampSchema,
  urlSchema,
  withTagIds,
  type EntityBase,
  type WithTags,
  patchOf
} from '../common'
import { BILLING_TYPES, CURRENCIES, type BillingType, type Currency } from './billing'

export const PROJECT_STATUSES = ['lead', 'active', 'paused', 'done', 'cancelled'] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

/** Project status as the UI writes it (main: search, pins, trash; renderer: the page). */
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  lead: 'Потенційний',
  active: 'У роботі',
  paused: 'На паузі',
  done: 'Завершено',
  cancelled: 'Скасовано'
}

export const projectInputSchema = z.object({
  clientId: idSchema.nullable().default(null),
  title: z.string().trim().min(1).max(MAX.title),
  description: z.string().max(MAX.jobPost).default(''),
  status: z.enum(PROJECT_STATUSES).default('active'),
  billing: z.enum(BILLING_TYPES).default('fixed'),
  /** Hourly rate — only for billing = hourly. */
  rate: z.number().min(0).max(100_000).default(0),
  /** Project price (fixed) or monthly fee (retainer). */
  fixedPrice: z.number().min(0).max(100_000_000).default(0),
  currency: z.enum(CURRENCIES).default('USD'),
  budgetHours: z.number().min(0).max(100_000).default(0),
  startAt: timestampSchema.nullable().default(null),
  dueAt: timestampSchema.nullable().default(null),
  repoUrl: urlSchema.default(''),
  stagingUrl: urlSchema.default(''),
  prodUrl: urlSchema.default(''),
  adminUrl: urlSchema.default(''),
  /** Freelance platform of the contract; null = direct. */
  platformId: idSchema.nullable().default(null),
  /** Platform fee % for this contract (Upwork: 0–15%, known at bidding); null = platform default. */
  feePercent: z.number().min(0).max(100).nullable().default(null),
  ...withTagIds
})
export const projectPatchSchema = patchOf(projectInputSchema)
export type ProjectInput = z.input<typeof projectInputSchema>
export type ProjectPatch = z.input<typeof projectPatchSchema>

/** Platform filter: an id, or 'direct' = no platform (прямі замовлення). */
const platformFilter = z.union([idSchema, z.literal('direct')]).optional()

export const clientListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  platformId: platformFilter
})
export type ClientListQuery = z.infer<typeof clientListQuerySchema>

export const projectListQuerySchema = z.object({
  clientId: idSchema.optional(),
  platformId: platformFilter,
  status: z.enum(PROJECT_STATUSES).optional(),
  search: z.string().max(200).optional(),
  tagId: idSchema.optional()
})
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>

export interface Project extends EntityBase, WithTags {
  clientId: string | null
  title: string
  description: string
  status: ProjectStatus
  billing: BillingType
  rate: number
  fixedPrice: number
  currency: Currency
  budgetHours: number
  startAt: number | null
  dueAt: number | null
  repoUrl: string
  stagingUrl: string
  prodUrl: string
  adminUrl: string
  platformId: string | null
  feePercent: number | null
  proposalId: string | null
  /** Set by main when the project goes «На паузі», cleared when it leaves it: a retainer is not billed meanwhile. */
  pausedAt: number | null
  /** Whole days of the retainer's earlier pauses — not billed (main keeps it, the forms never send it). */
  pausedDays: number
}

export interface ProjectSummary extends Project {
  clientName: string | null
  /** Accesses of the project itself: they go with it for good (secrets too) when it leaves the trash. */
  credentialCount: number
  platformName: string | null
  /** Fee actually applied: contract value or platform default. */
  effectiveFeePercent: number
  /** Paid payments after the platform fee, per currency — money that reached you. */
  netPaid: Partial<Record<Currency, number>>
  trackedMinutes: number
  /** Value of the work so far: hours × rate (hourly), price (fixed), fee × months (retainer), 0 (none). */
  earnedAmount: number
  /** Earned / tracked hours — the real hourly rate for fixed and retainer work; a fixed one not done yet — paid / hours. */
  effectiveRate: number | null
  /** Retainer only: number of billed months so far. */
  retainerMonths: number
  /**
   * Paid in the project's currency — the base of the progress («Оплачено X%»), «Залишилося отримати» and the rate.
   * Payments in other currencies are never converted into it: they are in `paid` only.
   */
  paidAmount: number
  /** Paid payments per currency, the project's own included (`paid[currency] === paidAmount`). */
  paid: Partial<Record<Currency, number>>
  /** In the project's currency: max(earned − paidAmount, open payments in that currency). */
  outstandingAmount: number
  /** Expected or invoiced payments of this project past their due date (any currency). */
  overduePayments: number
  /** Their sums per currency. */
  overdue: Partial<Record<Currency, number>>
}
