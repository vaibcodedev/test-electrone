/**
 * More of «Дошки», «Вакансії» and «Цілі» from the phone (ops-more.ts lists them with the rest): a card's sub-tasks, a
 * stage of a vacancy changed, a company card and a goal made. Cut from the desktop's own schemas, as everywhere; a
 * change carries the version the phone saw (`baseUpdatedAt`). Nothing here deletes.
 */
import { z } from 'zod'
import { cardCheckInputSchema } from '../boards'
import { idSchema, MAX_RECORD_TAGS, patchOf, timestampSchema } from '../common'
import { goalInputSchema } from '../freelance/goals'
import { COMPANY_SIZES, companyInputSchema } from '../jobs/companies'
import { stageInputSchema } from '../jobs/applications'
import { tagInputSchema } from '../system/records'
import { webUrl } from './ops-records'

/** Tags by name, as the phone shows them: Vault finds each one (any case) or makes it. */
export const tagNamesSchema = z.array(tagInputSchema.shape.name).max(MAX_RECORD_TAGS)

/** A sub-task of a card ticked or unticked: `id` — the card, `check` — its sub-task. */
export const cardTickOp = z
  .object({ type: z.literal('card.tick'), id: idSchema, check: idSchema, done: z.boolean() })
  .strict()

/** A new sub-task at the end of the card's list. */
export const cardSubtaskOp = z
  .object({ type: z.literal('card.subtask'), id: idSchema, text: cardCheckInputSchema.shape.text })
  .strict()

/** A stage's own fields: its vacancy stays the one it is of. */
const stageFields = stageInputSchema.pick({
  kind: true,
  title: true,
  at: true,
  durationMin: true,
  deadlineAt: true,
  status: true,
  location: true,
  interviewers: true,
  notes: true
})

/** A stage of a vacancy: an interview or a test task (Vault puts its time on the calendar itself). */
export const stageCreateOp = stageFields.extend({
  type: z.literal('stage.create'),
  applicationId: stageInputSchema.shape.applicationId
})

/**
 * A change of a stage (its status after the interview, a new time): `applicationId` — the vacancy it is of, to find
 * it by; Vault moves its calendar events as on the computer.
 */
export const stageUpdateOp = patchOf(stageFields)
  .extend({
    type: z.literal('stage.update'),
    id: idSchema,
    baseUpdatedAt: timestampSchema,
    applicationId: idSchema
  })
  .strict()

/** A company card of «Вакансії»: the name and what is known of it; no rating, tags or files. */
export const companyCreateOp = companyInputSchema
  .pick({ name: true, stack: true, location: true, contacts: true, notes: true })
  .extend({
    type: z.literal('company.create'),
    website: webUrl.default(''),
    reviewsUrl: webUrl.default(''),
    size: z.union([z.enum(COMPANY_SIZES), z.literal('')]).default('')
  })

export const GOAL_TARGET_ERROR = 'Ціль має бути більшою за нуль'
export const GOAL_RATE_ERROR = 'Частка — не більше 100%'

/** A goal's fields as the desktop's dialog asks them (the object the form's limits come from). */
export const goalFields = goalInputSchema.pick({
  title: true,
  metric: true,
  period: true,
  target: true,
  platformId: true,
  currency: true
})

const isRate = (metric: string): boolean => metric === 'reply_rate' || metric === 'hire_rate'

/** A goal of «Цілі», by the dialog's rules: a target above zero, a share up to 100%. */
export const goalCreateOp = goalFields
  .extend({ type: z.literal('goal.create') })
  .refine((g) => g.target > 0, { error: GOAL_TARGET_ERROR, path: ['target'] })
  .refine((g) => !isRate(g.metric) || g.target <= 100, { error: GOAL_RATE_ERROR, path: ['target'] })
