/** Clients. */

import { z } from 'zod'
import { MAX } from '../limits'
import {
  clientRatingSchema,
  clientSpentSchema,
  EMAIL_ERROR,
  hireRateSchema,
  idSchema,
  isLikelyEmail,
  isLikelyPhone,
  PHONE_ERROR,
  urlSchema,
  withTagIds,
  type EntityBase,
  type WithTags,
  patchOf
} from '../common'
import { BILLING_TYPES, CURRENCIES, type BillingType, type Currency } from './billing'

/** avoid = «не работать»: client to skip next time (see red flags). */
export const CLIENT_STATUSES = ['lead', 'active', 'paused', 'archived', 'avoid'] as const
export type ClientStatus = (typeof CLIENT_STATUSES)[number]

export const clientInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX.name),
  company: z.string().max(MAX.name).default(''),
  // Only new values are checked (per-field patches): an old unusual email never blocks other edits.
  email: z.string().trim().max(320).refine(isLikelyEmail, EMAIL_ERROR).default(''),
  phone: z.string().trim().max(50).refine(isLikelyPhone, PHONE_ERROR).default(''),
  messenger: z.string().max(MAX.name).default(''),
  website: urlSchema.default(''),
  notes: z.string().max(MAX.note).default(''),
  status: z.enum(CLIENT_STATUSES).default('active'),
  currency: z.enum(CURRENCIES).default('USD'),
  /** Preferred billing for new projects of this client. */
  defaultBilling: z.enum(BILLING_TYPES).default('fixed'),
  /** Hourly rate (hourly) or monthly fee (retainer) used as default for new projects. */
  defaultRate: z.number().min(0).max(100_000_000).default(0),
  /** Where the client came from (freelance platform); null = direct/unknown. */
  platformId: idSchema.nullable().default(null),
  country: z.string().max(MAX.label).default(''),
  rating: clientRatingSchema.nullable().default(null),
  /** Total spent on the platform (as shown on the client profile). */
  totalSpent: clientSpentSchema.nullable().default(null),
  hireRate: hireRateSchema.nullable().default(null),
  paymentVerified: z.boolean().nullable().default(null),
  /** Notes on how to communicate with this client. */
  howToCommunicate: z.string().max(MAX.note).default(''),
  ...withTagIds
})
export const clientPatchSchema = patchOf(clientInputSchema)
export type ClientInput = z.input<typeof clientInputSchema>
export type ClientPatch = z.input<typeof clientPatchSchema>

export interface Client extends EntityBase, WithTags {
  name: string
  company: string
  email: string
  phone: string
  messenger: string
  website: string
  notes: string
  status: ClientStatus
  currency: Currency
  defaultBilling: BillingType
  defaultRate: number
  platformId: string | null
  country: string
  rating: number | null
  totalSpent: number | null
  hireRate: number | null
  paymentVerified: boolean | null
  howToCommunicate: string
}

export interface ClientSummary extends Client {
  projectCount: number
  activeProjectCount: number
  trackedMinutes: number
  /**
   * Sums over all the client's projects per currency, never converted — the same numbers as the project pages and
   * the CRM overview. paid / overdue — by the payment's currency; outstanding — by the project's currency.
   */
  paid: Partial<Record<Currency, number>>
  outstanding: Partial<Record<Currency, number>>
  /** Expected or invoiced payments past their due date, over all the client's projects. */
  overduePayments: number
  overdue: Partial<Record<Currency, number>>
  /**
   * The client's own accesses (not its projects'): they are deleted for good with the client when the trash is
   * emptied — the delete confirmation says how many.
   */
  credentialCount: number
}
