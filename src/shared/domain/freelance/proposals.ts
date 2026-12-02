/** Proposals pipeline. */

import { z } from 'zod'
import { MAX } from '../limits'
import {
  clientRatingSchema,
  clientSpentSchema,
  hireRateSchema,
  idSchema,
  timestampSchema,
  urlSchema,
  withTagIds,
  type EntityBase,
  type WithTags,
  patchOf
} from '../common'

/* ───────────── Proposals ───────────── */

export const PROPOSAL_STATUSES = [
  'draft',
  'sent',
  'viewed',
  'replied',
  'interview',
  'offer',
  'hired',
  'declined',
  'no_reply',
  'withdrawn',
  'closed'
] as const

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number]

/** Proposal status as the UI writes it (main: search, pins, trash; renderer: the page). */
export const PROPOSAL_STATUS_LABEL: Record<ProposalStatus, string> = {
  draft: 'Чернетка',
  sent: 'Надіслано',
  viewed: 'Переглянуто',
  replied: 'Відповіли',
  interview: 'Інтерв’ю',
  offer: 'Офер',
  hired: 'Контракт',
  declined: 'Відмова',
  no_reply: 'Без відповіді',
  withdrawn: 'Відкликано',
  closed: 'Вакансію закрито'
}

export const BID_TYPES = ['fixed', 'hourly'] as const

export type BidType = (typeof BID_TYPES)[number]

/** Upwork's own «Proposals» buckets on a job post, stored as these short strings. */
export const PROPOSAL_COUNTS = ['<5', '5–10', '10–15', '15–20', '20–50', '50+'] as const

export type ProposalCount = (typeof PROPOSAL_COUNTS)[number]

export const PROPOSAL_COUNT_LABEL: Record<ProposalCount, string> = {
  '<5': 'Менше 5',
  '5–10': '5–10',
  '10–15': '10–15',
  '15–20': '15–20',
  '20–50': '20–50',
  '50+': '50+'
}

/**
 * The bucket an old free-text value means — «20 to 50», «20-50», «Less than 5», «менше 5», «50+» — or null when it
 * matches none (it is then kept and shown as it was written).
 */
export function proposalCountOf(text: string): ProposalCount | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!t) return null
  if (/^(<\s*5|less than 5|менше 5|меньше 5|до 5)$/.test(t)) return '<5'
  if (/^50\s*\+$|^50 (or more|і більше|и более)$/.test(t)) return '50+'
  const m = /^(\d+)\s*(?:[-–—]|to|до)\s*(\d+)$/.exec(t)
  const pair = m ? `${m[1]}–${m[2]}` : ''
  return (PROPOSAL_COUNTS as readonly string[]).includes(pair) ? (pair as ProposalCount) : null
}

export const proposalInputSchema = z.object({
  platformId: idSchema,
  jobTitle: z.string().trim().min(1).max(MAX.title),
  jobUrl: urlSchema.default(''),
  jobDescription: z.string().max(MAX.jobPost).default(''),
  /** Type of task: "Next.js", "Вёрстка", "Боты"… (free text with suggestions). */
  niche: z.string().trim().max(MAX.label).default(''),
  status: z.enum(PROPOSAL_STATUSES).default('sent'),
  sentAt: timestampSchema.nullable().default(null),
  credits: z.number().int().min(0).max(1000).default(0),
  boostCredits: z.number().int().min(0).max(1000).default(0),
  bidType: z.enum(BID_TYPES).default('fixed'),
  /** One bid: an hourly rate or a fixed price (a million is far past any real job post). */
  bidAmount: z.number().min(0).max(1_000_000).default(0),
  /** Service fee % shown at bidding time (Upwork shows the exact one only then). */
  feePercent: z.number().min(0).max(100).nullable().default(null),
  coverLetter: z.string().max(MAX.letter).default(''),
  templateId: idSchema.nullable().default(null),
  clientId: idSchema.nullable().default(null),
  clientName: z.string().max(MAX.name).default(''),
  clientCountry: z.string().max(100).default(''),
  clientRating: clientRatingSchema.nullable().default(null),
  clientSpent: clientSpentSchema.nullable().default(null),
  clientHireRate: hireRateSchema.nullable().default(null),
  paymentVerified: z.boolean().nullable().default(null),
  /**
   * Competition shown on the job: one of Upwork's buckets, or '' — not set. A free text written before the choice
   * («20 to 50») stays in the record and is shown as it was; only a bucket can be saved now.
   */
  proposalsOnJob: z.union([z.enum(PROPOSAL_COUNTS), z.literal('')]).default(''),
  /** Ids of pre-checklist items that were ticked. */
  checks: z.array(z.string().max(40)).max(30).default([]),
  /** Marks a strong proposal worth reusing. */
  starred: z.boolean().default(false),
  notes: z.string().max(MAX.note).default(''),
  ...withTagIds
})

export const proposalPatchSchema = patchOf(proposalInputSchema.omit({ platformId: true }))

export type ProposalInput = z.input<typeof proposalInputSchema>

export type ProposalPatch = z.input<typeof proposalPatchSchema>

export const proposalListQuerySchema = z.object({
  platformId: idSchema.optional(),
  status: z.enum(PROPOSAL_STATUSES).optional(),
  niche: z.string().max(100).optional(),
  starred: z.boolean().optional(),
  search: z.string().max(200).optional(),
  tagId: idSchema.optional()
})

export type ProposalListQuery = z.infer<typeof proposalListQuerySchema>

export interface Proposal extends EntityBase, WithTags {
  platformId: string
  jobTitle: string
  jobUrl: string
  jobDescription: string
  niche: string
  status: ProposalStatus
  sentAt: number | null
  credits: number
  boostCredits: number
  bidType: BidType
  bidAmount: number
  feePercent: number | null
  coverLetter: string
  templateId: string | null
  clientId: string | null
  clientName: string
  clientCountry: string
  clientRating: number | null
  clientSpent: number | null
  clientHireRate: number | null
  paymentVerified: boolean | null
  proposalsOnJob: string
  checks: string[]
  starred: boolean
  notes: string
  /** When the status first moved to replied / hired (for response-time stats). */
  repliedAt: number | null
  hiredAt: number | null
  /** Contract (CRM project) created from this proposal. */
  projectId: string | null
}
