/**
 * ШІ у фінпланах (план.md §23, етап 5): a phrase → the fields of «Новий план», and «Пояснити розрахунок». Nothing is
 * sent until the person has read what goes and pressed «Надіслати»: main builds the request once, shows it
 * (`PlanAiPreview`) and sends exactly that text by its id — the renderer can't add anything to it. The model never
 * computes the plan: the engine's figures are its data, and figures it made up itself are pointed out.
 */
import { z } from 'zod'
import { idSchema } from './common'
import { monthSchema, planInputSchema, PLAN_KINDS } from './plans'

/** The phrase is the only free text that goes: a sentence, not a story. */
export const PLAN_AI_PHRASE_MAX = 300

export const planAiPhraseSchema = z.object({
  phrase: z.string().trim().min(1).max(PLAN_AI_PHRASE_MAX)
})
export const planAiPlanSchema = z.object({ planId: idSchema })
export const planAiSendSchema = z.object({ id: z.string().min(1).max(64) })

/** What will be sent, built by main: the person reads it before «Надіслати». */
export interface PlanAiPreview {
  /** Names this exact request: «Надіслати» sends it by the id, unchanged. */
  id: string
  /** The provider in sentences («Google Gemini»). */
  provider: string
  /** The provider's privacy note ('' — none). */
  privacy: string
  /** Runs on this computer: nothing leaves it. */
  local: boolean
  /** The instructions to the model (the system prompt). */
  system: string
  /** The data: the request itself. */
  prompt: string
}

/**
 * The plan fields a model may fill. Each is checked by `planInputSchema`'s own rules (the limits of the form); the kind
 * and both months are required — nothing important is guessed by a default.
 */
export const planDraftSchema = z.object({
  title: planInputSchema.shape.title.optional(),
  kind: z.enum(PLAN_KINDS),
  amount: planInputSchema.shape.amount,
  currency: planInputSchema.shape.currency,
  startMonth: monthSchema,
  deadline: monthSchema,
  cushionMonths: planInputSchema.shape.cushionMonths,
  debtOrder: planInputSchema.shape.debtOrder
})
export type PlanDraft = z.output<typeof planDraftSchema>

/** A reply that didn't make a valid plan is not an exception (nothing about it goes to the journal). */
export type PlanDraftResult = { ok: true; draft: PlanDraft } | { ok: false; error: string }

export type PlanExplainResult =
  | {
      ok: true
      /** The model's words (Markdown, shown without links or pictures). */
      text: string
      /** Numbers in the text that the app's calculation doesn't have: the model's own, pointed out to the person. */
      unverified: string[]
    }
  | { ok: false; error: string }
