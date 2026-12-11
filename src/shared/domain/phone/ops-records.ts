/**
 * What the phone may add outside Фінанси: one strict schema per operation, cut from the desktop's own create schema
 * (`.pick`), so the limits and the defaults are the desktop's. Only new records — the phone never edits or deletes
 * (ticking checklist items is the one change it makes). No tags, files or pictures; links are http(s) only.
 */
import { z } from 'zod'
import { bookmarkInputSchema } from '../bookmarks'
import { checklistInputSchema } from '../checklists'
import { claudeInputSchema } from '../claude'
import { idSchema, timestampSchema } from '../common'
import { clientInputSchema } from '../crm/clients'
import { projectInputSchema } from '../crm/projects'
import { BILLING_TYPES, CURRENCIES } from '../crm/billing'
import { wordInputSchema } from '../english'
import { templateInputSchema } from '../freelance/templates'
import { ideaInputSchema } from '../ideas'
import { questionInputSchema } from '../jobs/questions'
import { libraryInputSchema } from '../libraries'
import { MAX } from '../limits'
import { noteInputSchema } from '../notes'

/** http(s) or nothing: a phone can't send `file:`, `javascript:` or a path. */
export function isWebUrl(value: string): boolean {
  const v = value.trim()
  if (!v) return true
  try {
    const url = new URL(v)
    return (url.protocol === 'https:' || url.protocol === 'http:') && !!url.hostname
  } catch {
    return false
  }
}

export const WEB_URL_ERROR = 'Посилання — лише http:// або https://'

export const webUrl = z.string().trim().max(2048).refine(isWebUrl, WEB_URL_ERROR)

/** Ticks made on the phone before Vault started the run: at most one per item. */
const MAX_TICKS = 300

/** A tick on the phone: `at` — when (the phone's clock), so a later change on the computer wins. */
export const phoneTickSchema = z.object({
  item: idSchema,
  done: z.boolean(),
  at: timestampSchema
})

/**
 * «Запустити» a checklist template: the run is made by Vault (the same as on the computer), then the ticks made on the
 * phone meanwhile are applied. `ticks[].item` — the template's item ids (the run copies them in order).
 */
export const checklistStartOp = z.object({
  type: z.literal('checklist.start'),
  templateId: idSchema,
  title: checklistInputSchema.shape.title,
  projectId: idSchema.nullable().default(null),
  ticks: z.array(phoneTickSchema).max(MAX_TICKS).default([])
})

/** A new checklist template: the items are one per line (empty lines dropped); Vault makes it as an import does. */
export const CHECKLIST_ITEMS_MAX = 200
export const checklistCreateOp = z.object({
  type: z.literal('checklist.create'),
  title: checklistInputSchema.shape.title,
  description: checklistInputSchema.shape.description,
  items: z.string().max(CHECKLIST_ITEMS_MAX * 200)
})

/**
 * A tick in a run: `run` — the run's id, or `startOp` — the id of the inbox item that starts it (the run is not in a
 * snapshot yet; `item` is then the template's item id). Exactly one of the two.
 */
export const checklistTickOp = z
  .object({
    type: z.literal('checklist.tick'),
    run: idSchema.optional(),
    startOp: idSchema.optional(),
    item: idSchema,
    done: z.boolean(),
    at: timestampSchema
  })
  .refine((o) => (o.run === undefined) !== (o.startOp === undefined), {
    message: 'run or startOp'
  })

export const templateCreateOp = templateInputSchema
  .pick({ situation: true, title: true, trigger: true, body: true, note: true })
  .extend({ type: z.literal('template.create') })

export const clientCreateOp = clientInputSchema
  .pick({
    name: true,
    company: true,
    email: true,
    phone: true,
    messenger: true,
    country: true,
    notes: true,
    status: true,
    platformId: true
  })
  .extend({ type: z.literal('client.create'), website: webUrl.default('') })

/**
 * A project. Left out `billing` / `amount` / `currency` / `platformId` — the client's usual terms, as the desktop
 * dialog fills them in when a client is picked; without a client — the desktop's defaults.
 */
export const projectCreateOp = projectInputSchema
  .pick({
    title: true,
    clientId: true,
    description: true,
    status: true,
    startAt: true,
    dueAt: true
  })
  .extend({
    type: z.literal('project.create'),
    billing: z.enum(BILLING_TYPES).optional(),
    /** The hourly rate (hourly) or the price / monthly fee (fixed, retainer). */
    amount: z.number().min(0).max(100_000_000).optional(),
    currency: z.enum(CURRENCIES).optional(),
    platformId: idSchema.nullable().optional()
  })

export const ideaCreateOp = ideaInputSchema
  .pick({ title: true, body: true, status: true, impact: true })
  .extend({ type: z.literal('idea.create') })

export const noteCreateOp = noteInputSchema
  .pick({ title: true, body: true, folder: true })
  .extend({ type: z.literal('note.create') })

export const claudeCreateOp = claudeInputSchema
  .pick({ kind: true, title: true, summary: true, content: true, works: true })
  .extend({ type: z.literal('claude.create'), url: webUrl.default('') })

export const libraryCreateOp = libraryInputSchema
  .pick({ name: true, purpose: true, notes: true, installCmd: true, status: true })
  .extend({
    type: z.literal('library.create'),
    npmUrl: webUrl.default(''),
    githubUrl: webUrl.default(''),
    docsUrl: webUrl.default('')
  })

/** A link: Vault saves it as from the browser extension (the same page twice — one bookmark) and reads the site itself. */
export const bookmarkCreateOp = z.object({
  type: z.literal('bookmark.create'),
  url: webUrl.refine((v) => v.length > 0, WEB_URL_ERROR),
  title: z.string().trim().max(MAX.title).default(''),
  kind: bookmarkInputSchema.shape.kind.optional(),
  notes: bookmarkInputSchema.shape.notes
})

export const wordCreateOp = wordInputSchema
  .pick({
    term: true,
    translation: true,
    kind: true,
    transcription: true,
    example: true,
    exampleTranslation: true,
    context: true,
    notes: true
  })
  .extend({ type: z.literal('word.create') })

export const questionCreateOp = questionInputSchema
  .pick({ category: true, topic: true, question: true, answer: true, lang: true, difficulty: true })
  .extend({ type: z.literal('question.create') })
