/** AI settings (config.json, outside the database) and what main tells the renderer. */

import { z } from 'zod'
import { entityRefSchema, patchOf } from '../common'
import { AI_PRESET_IDS, isLocalUrl } from './presets'
import type { AiTypicalPrice } from './prices'

/* ───────────── Settings (config.json, outside the database) ───────────── */

const HTTP_URL = /^https?:\/\/[^\s/?#]+[^\s]*$/i

/**
 * Plain http only to this computer: to another one the key and record texts would cross the network unencrypted.
 * Checked where the address is typed (aiConfigSchema) and before a request; a stored old address stays readable.
 */
export function insecureAiAddress(url: string): boolean {
  return /^http:/i.test(url.trim()) && !isLocalUrl(url.trim())
}

export const INSECURE_AI_ADDRESS =
  'Адреса не на цьому комп’ютері — лише https://, інакше ключ і тексти записів підуть мережею незашифрованими'

/** Price per 1M tokens, USD, up to this (the dearest models cost tens). */
export const AI_PRICE_MAX = 1000

const priceField = z.number().min(0).max(AI_PRICE_MAX).nullable()

/** «Ціна за 1M токенів»: the person's own price; a part left empty (null) is not counted. */
export const aiPriceSchema = z.object({ input: priceField, output: priceField })

export type AiPrice = z.infer<typeof aiPriceSchema>

/** Address of «Своя адреса»; the other presets carry their own. */
const addressField = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || HTTP_URL.test(v), 'Адреса має починатися з http:// або https://')

export const aiSettingsSchema = z.object({
  /** Off by default: nothing is sent anywhere until the person switches it on. */
  enabled: z.boolean().default(false),
  /** The simplest free option first. */
  preset: z.enum(AI_PRESET_IDS).default('gemini'),
  baseUrl: addressField.default(''),
  /** Empty = the preset's recommended model. Cleared when the provider changes. */
  model: z.string().trim().max(120).default(''),
  /** Requests a day: a cap on spending (and on a runaway loop). */
  dailyLimit: z.number().int().min(1).max(5000).default(100),
  /** Cloud presets the person allowed to receive record texts (asked once per provider). */
  consented: z.array(z.enum(AI_PRESET_IDS)).max(AI_PRESET_IDS.length).default([]),
  /** The person's price per 1M tokens; null — the model's typical one (if Vault knows it). Reset with the model. */
  price: aiPriceSchema.nullable().default(null),
  /** «Розумний пошук по базі»: the question's words are widened with synonyms by the model before the search. */
  smartSearch: z.boolean().default(true)
})

export type AiSettings = z.infer<typeof aiSettingsSchema>

export const DEFAULT_AI_SETTINGS: AiSettings = aiSettingsSchema.parse({})

/** What the settings screen may change; consent is given only by the warning before the first request. */
export const aiConfigSchema = aiSettingsSchema.omit({ consented: true }).extend({
  baseUrl: addressField.refine((v) => !insecureAiAddress(v), INSECURE_AI_ADDRESS).default('')
})

export const aiConfigPatchSchema = patchOf(aiConfigSchema)

export type AiConfigPatch = z.infer<typeof aiConfigPatchSchema>

export const aiKeySchema = z.object({ key: z.string().trim().min(1).max(500) })

/** Today's requests and tokens (resets at local midnight). */
export const aiUsageSchema = z.object({
  day: z.string().max(10),
  requests: z.number().int().min(0),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0)
})

export type AiUsage = z.infer<typeof aiUsageSchema>

const count = z.number().int().min(0).default(0)

/**
 * One calendar month of requests (config.json `aiMonths`, the current and the previous one): tokens as the provider
 * counted them, or estimated by the text length when it didn't say; the approximate cost of the requests that had a
 * price, and how many had none.
 */
export const aiMonthUsageSchema = z.object({
  /** `YYYY-MM`, local time. */
  month: z.string().regex(/^\d{4}-\d{2}$/),
  requests: count,
  inputTokens: count,
  outputTokens: count,
  /** Requests whose tokens were estimated from the text (the provider sent no usage). */
  estimated: count,
  /** USD of the priced requests (local models count as $0). */
  cost: z.number().min(0).default(0),
  /** Requests counted in `cost`. */
  priced: count,
  /** Requests without a price: not in `cost`. */
  unpriced: count
})

export type AiMonthUsage = z.infer<typeof aiMonthUsageSchema>

export const aiMonthsSchema = z.array(aiMonthUsageSchema).max(12)

/* ───────────── What main tells the renderer ───────────── */

/** «Ціна за 1M токенів» as the settings show it. */
export interface AiPriceStatus {
  /** What a request is counted with now; null — that part isn't counted. */
  input: number | null
  output: number | null
  /** The person set it (null — the typical one, or none). */
  custom: AiPrice | null
  /** The model's typical price, when Vault knows it. */
  typical: AiTypicalPrice | null
  /** A model on this computer: free, the fields are hidden. */
  free: boolean
}

export interface AiStatus {
  settings: Omit<AiSettings, 'consented'>
  /** Where requests go and with which model (the preset's while the fields are empty; '' = auto). */
  baseUrl: string
  model: string
  local: boolean
  /** Last four characters of the saved key («••••1a2b»); null — no key. The key itself never leaves main. */
  keyHint: string | null
  /** Why requests can't be sent yet, in Ukrainian; null when everything is filled in. */
  missing: string | null
  /** Switched on and nothing missing: features like «Запропонувати мітки» show up. */
  ready: boolean
  /** The record text may go to this provider (always true for local ones). */
  consented: boolean
  usage: { requests: number; inputTokens: number; outputTokens: number; limit: number }
  /** This month so far (zeros on the 1st), and the previous month when it had requests. */
  month: AiMonthUsage
  previousMonth: AiMonthUsage | null
  price: AiPriceStatus
}

export interface AiTestResult {
  model: string
  ms: number
}

/** One «+ мітка» chip: an existing tag (`tagId`) or a new name to create on click. */
export interface AiTagSuggestion {
  name: string
  tagId: string | null
  color: string | null
}

/**
 * Names one request of a feature, so `ai.cancel` stops it and nothing else: the renderer makes one per request
 * (`crypto.randomUUID()`), ШІ у фінпланах uses the id of the shown request.
 */
export const aiRequestKeySchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w-]+$/)

export const aiCancelSchema = z.object({ key: aiRequestKeySchema }).optional()

export type AiCancelInput = z.infer<typeof aiCancelSchema>

export const aiSuggestTagsSchema = z.object({
  ref: entityRefSchema,
  /** The person has just agreed in the warning that the text goes to this cloud provider. */
  consent: z.boolean().optional(),
  /** `ai.cancel({ key })` stops this request only (the record closed). */
  key: aiRequestKeySchema.optional()
})

export type AiSuggestTagsInput = z.infer<typeof aiSuggestTagsSchema>
