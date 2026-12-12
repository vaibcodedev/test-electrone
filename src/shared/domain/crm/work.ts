/** Time tracking, payments and the composed views of a client, a project and the CRM overview. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, timestampSchema, patchOf } from '../common'
import type { Credential } from '../credentials'
import { CURRENCIES, type Currency } from './billing'
import type { Client, ClientSummary } from './clients'
import type { ProjectStatus, ProjectSummary } from './projects'

/* ───────────── Time tracking ───────────── */

export const timeEntryInputSchema = z.object({
  projectId: idSchema,
  description: z.string().max(MAX.short).default(''),
  startedAt: timestampSchema,
  endedAt: timestampSchema.nullable().default(null),
  billable: z.boolean().default(true)
})
export const timeEntryPatchSchema = patchOf(timeEntryInputSchema)
export type TimeEntryInput = z.input<typeof timeEntryInputSchema>
export type TimeEntryPatch = z.input<typeof timeEntryPatchSchema>

export interface TimeEntry {
  id: string
  projectId: string
  description: string
  startedAt: number
  endedAt: number | null
  minutes: number
  billable: boolean
  createdAt: number
}

export interface RunningTimer extends TimeEntry {
  projectTitle: string
}

/* ───────────── Payments ───────────── */

export const PAYMENT_STATUSES = ['expected', 'invoiced', 'paid', 'cancelled'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const paymentInputSchema = z.object({
  projectId: idSchema,
  amount: z.number().min(0).max(100_000_000),
  currency: z.enum(CURRENCIES).default('USD'),
  status: z.enum(PAYMENT_STATUSES).default('expected'),
  dueAt: timestampSchema.nullable().default(null),
  paidAt: timestampSchema.nullable().default(null),
  note: z.string().max(MAX.short).default('')
})
/** A stage stays in its project: moving it would skip the other project's price check (it is not offered either). */
export const paymentPatchSchema = patchOf(paymentInputSchema.omit({ projectId: true }))
export type PaymentInput = z.input<typeof paymentInputSchema>
export type PaymentPatch = z.input<typeof paymentPatchSchema>

export interface Payment {
  id: string
  projectId: string
  amount: number
  currency: Currency
  status: PaymentStatus
  dueAt: number | null
  paidAt: number | null
  /** The platform fee (%) fixed when it was marked paid; null — not paid yet (the project's fee applies). */
  feePercent: number | null
  note: string
  createdAt: number
  /** Derived: expected/invoiced and dueAt in the past. */
  overdue: boolean
}

export interface ProjectDetails {
  project: ProjectSummary
  client: Client | null
  payments: Payment[]
  credentials: Credential[]
}

export interface ClientDetails {
  client: ClientSummary
  projects: ProjectSummary[]
  credentials: Credential[]
}

export interface CrmOverview {
  monthMinutes: number
  weekMinutes: number
  paidThisMonth: Partial<Record<Currency, number>>
  outstanding: Partial<Record<Currency, number>>
  activeProjects: number
  /** Live projects of any status (the «з N усього» under «Проєкти в роботі»). */
  totalProjects: number
  overduePayments: number
  /** Live projects per status — counts for the status chips on /clients. */
  projectsByStatus: Record<ProjectStatus, number>
  /** Live clients and projects per platform id; key 'direct' — without a platform. */
  byPlatform: Record<string, { clients: number; projects: number }>
}
