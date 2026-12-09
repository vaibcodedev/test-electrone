/** AI settings (config.json, outside the database) and what main tells the renderer. */

import { z } from 'zod'
import { entityRefSchema, patchOf } from '../common'
import { AI_PRESET_IDS, isLocalUrl } from './presets'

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
  consented: z.array(z.enum(AI_PRESET_IDS)).max(AI_PRESET_IDS.length).default([])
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

/* ───────────── What main tells the renderer ───────────── */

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
