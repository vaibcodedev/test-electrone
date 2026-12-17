/** Payload shapes of the import kinds that need more than a `pick` of the module's input schema. */

import { z } from 'zod'
import { MAX } from '../limits'
import { checklistImportSchema } from '../checklists'
import {
  NON_TECH_CATEGORIES,
  QUESTION_CATEGORIES,
  QUESTION_GROUPS,
  questionInputSchema
} from '../jobs'
import { ideaInputSchema } from '../ideas'
import { IMPORT_MAX_ITEMS } from './kinds'
import { withImportTags } from './tags'

/** What JSON import says when the text is neither shape (a wrong wrapper key, a single object). */
const NOT_A_LIST = 'очікується масив записів [ … ] або об’єкт { "items": [ … ] }'

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * `[…]` or `{ "items": […] }` → the array, 1…500 items. The wrapper is taken off before checking (not a union
 * of the two shapes): a bad record is then reported as «Запис N → Поле», not as a wrong shape of the whole text.
 */
export function arrayPayload<T extends z.ZodType>(item: T): z.ZodType<z.output<T>[]> {
  return z.preprocess(
    (v) => (isObject(v) && 'items' in v ? v.items : v),
    z
      // Only the shape: the limits keep the shared messages («потрібен хоча б один запис»).
      .array(item, { error: (issue) => (issue.code === 'invalid_type' ? NOT_A_LIST : undefined) })
      .min(1)
      .max(IMPORT_MAX_ITEMS)
  )
}

export const questionItem = questionInputSchema
  .pick({ topic: true, question: true, answer: true, lang: true, difficulty: true })
  .extend({
    /** Either the exact category or just the group: «technical» / «nontechnical». */
    category: z.enum(QUESTION_CATEGORIES).optional(),
    group: z.enum(QUESTION_GROUPS).optional(),
    ...withImportTags
  })
  .transform(({ group, category, ...rest }) => ({
    ...rest,
    category: category ?? (group === 'nontechnical' ? NON_TECH_CATEGORIES[0] : 'technical')
  }))

export const ideaItem = ideaInputSchema
  .pick({ title: true, body: true, status: true, impact: true })
  .extend({ description: z.string().max(MAX.article).optional(), ...withImportTags })
  .transform(({ description, ...rest }) => ({ ...rest, body: rest.body || description || '' }))

export const checklistItem = checklistImportSchema.extend(withImportTags)

/**
 * Checklist templates: one template object (as «Скопіювати як JSON» gives it and older files have), an array of
 * them or `{ "items": […] }`. A single template is wrapped into an array, so main always creates a list.
 */
export const checklistPayload = z.preprocess(
  (v) => (isObject(v) && !('items' in v) ? [v] : v),
  arrayPayload(checklistItem)
)
