/** Freelance platforms. */

import { z } from 'zod'
import { MAX } from '../limits'
import { hexColorSchema, patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'

/* ───────────── Platforms ───────────── */

export const PLATFORM_KINDS = ['upwork', 'freelancehunt', 'direct', 'other'] as const

export type PlatformKind = (typeof PLATFORM_KINDS)[number]

/** One pre-proposal check, e.g. "Оплата верифицирована". */
export const preCheckSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(MAX.name)
})

export type PreCheck = z.infer<typeof preCheckSchema>

export const platformInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX.label),
  kind: z.enum(PLATFORM_KINDS).default('other'),
  color: hexColorSchema.default(null),
  currency: z.enum(CURRENCIES).default('USD'),
  /** Name of paid bid credits ("Connects"); empty = platform has no paid bids. */
  creditsName: z.string().max(40).default(''),
  /** Default price of one credit when buying (in platform currency). */
  creditPrice: z.number().min(0).max(1000).default(0),
  /** Default service fee %, overridden per contract (Upwork: 0–15%). */
  defaultFeePercent: z.number().min(0).max(100).default(0),
  /** Checklist shown before sending a proposal on this platform. */
  preChecklist: z.array(preCheckSchema).max(30).default([]),
  notes: z.string().max(MAX.note).default(''),
  archived: z.boolean().default(false)
})

export const platformPatchSchema = patchOf(platformInputSchema)

export type PlatformInput = z.input<typeof platformInputSchema>

export type PlatformPatch = z.input<typeof platformPatchSchema>

export interface Platform {
  id: string
  name: string
  kind: PlatformKind
  color: string | null
  currency: Currency
  creditsName: string
  creditPrice: number
  defaultFeePercent: number
  preChecklist: PreCheck[]
  notes: string
  archived: boolean
  position: number
  createdAt: number
  updatedAt: number
}

/** What «Оплату верифіковано» means (proposal, its card, a client's platform): Upwork's «Payment verified». */
export const VERIFIED_HINT =
  'Клієнт підтвердив спосіб оплати на майданчику (на Upwork — позначка «Payment verified»): менший ризик, що робота лишиться неоплаченою.'
