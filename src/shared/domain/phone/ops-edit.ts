/**
 * What the phone may change in records Vault sent it (never delete): one strict schema per record type, cut from the
 * operation that adds such a record (and so from the desktop's own schema) — the same limits, nothing required, no
 * defaults (`patchOf`): the phone sends only the fields the person changed.
 *
 * Conflicts: an edit carries what the phone saw. `baseUpdatedAt` — the record's `updatedAt` in its snapshot: Vault
 * refuses the edit when the record changed on the computer since. Income and expenses have no `updatedAt` on the phone
 * (an expense has none at all): their edit carries `base` — the fields as the snapshot showed them — and Vault refuses
 * it when any of them is different now.
 */
import { z } from 'zod'
import { checklistInputSchema, checklistItemInputSchema } from '../checklists'
import { bookmarkInputSchema } from '../bookmarks'
import { idSchema, patchOf, timestampSchema } from '../common'
import { debtInputSchema } from '../debts/schemas'
import { regularIncomeInputSchema } from '../finance/income'
import { subscriptionInputSchema } from '../finance/subscriptions'
import { MAX } from '../limits'
import { planInputSchema } from '../plans/plan'
import {
  expenseCreateOp,
  incomeCreateOp,
  regularIncomeCreateOp,
  subscriptionFields
} from './ops-finance'
import {
  CHECKLIST_ITEMS_MAX,
  claudeCreateOp,
  clientCreateOp,
  ideaCreateOp,
  libraryCreateOp,
  noteCreateOp,
  projectCreateOp,
  questionCreateOp,
  templateCreateOp,
  webUrl,
  WEB_URL_ERROR,
  wordCreateOp
} from './ops-records'

/** The record and the version of it the phone saw. */
const seen = { id: idSchema, baseUpdatedAt: timestampSchema }

export const templateUpdateOp = patchOf(templateCreateOp.omit({ type: true }))
  .extend({ type: z.literal('template.update'), ...seen })
  .strict()

export const clientUpdateOp = patchOf(clientCreateOp.omit({ type: true }))
  .extend({ type: z.literal('client.update'), ...seen })
  .strict()

/** `amount` — the rate (hourly) or the price / monthly fee, as when adding; Vault puts it where the billing keeps it. */
export const projectUpdateOp = patchOf(projectCreateOp.omit({ type: true }))
  .extend({ type: z.literal('project.update'), ...seen })
  .strict()

export const ideaUpdateOp = patchOf(ideaCreateOp.omit({ type: true }))
  .extend({ type: z.literal('idea.update'), ...seen })
  .strict()

export const noteUpdateOp = patchOf(noteCreateOp.omit({ type: true }))
  .extend({ type: z.literal('note.update'), ...seen })
  .strict()

export const claudeUpdateOp = patchOf(claudeCreateOp.omit({ type: true }))
  .extend({ type: z.literal('claude.update'), ...seen })
  .strict()

export const libraryUpdateOp = patchOf(libraryCreateOp.omit({ type: true }))
  .extend({ type: z.literal('library.update'), ...seen })
  .strict()

/** A bookmark keeps a title and a link (Vault read the site when it was added). */
export const bookmarkUpdateOp = patchOf(
  bookmarkInputSchema.pick({ title: true, kind: true, notes: true })
)
  .extend({
    type: z.literal('bookmark.update'),
    ...seen,
    url: webUrl.refine((v) => v.length > 0, WEB_URL_ERROR).optional()
  })
  .strict()

export const wordUpdateOp = patchOf(wordCreateOp.omit({ type: true }))
  .extend({ type: z.literal('word.update'), ...seen })
  .strict()

export const questionUpdateOp = patchOf(questionCreateOp.omit({ type: true }))
  .extend({ type: z.literal('question.update'), ...seen })
  .strict()

/** A checklist template: its name, description and the texts of its items (by the item's id). */
export const checklistUpdateOp = patchOf(
  checklistInputSchema.pick({ title: true, description: true })
)
  .extend({
    type: z.literal('checklist.update'),
    ...seen,
    items: z
      .array(z.object({ id: idSchema, text: checklistItemInputSchema.shape.text }).strict())
      .max(CHECKLIST_ITEMS_MAX)
      .optional()
  })
  .strict()

/**
 * A debt's terms. Who owes whom, the currency and «Станом на» stay as they are (with history they can't change on the
 * computer either: past months would be rewritten).
 */
export const debtUpdateOp = patchOf(
  debtInputSchema.pick({
    title: true,
    kind: true,
    startBalance: true,
    dueAt: true,
    minPayment: true,
    minPercent: true,
    payDay: true,
    rate: true,
    ratePeriod: true,
    graceUntil: true,
    paymentsLeft: true,
    monthlyFee: true,
    feeStopsEarly: true,
    note: true
  })
)
  .extend({ type: z.literal('debt.update'), ...seen })
  .strict()

/**
 * A plan's question. Its kind, «Уже відкладено» and the chosen debts change on the computer: there they are counted
 * against the money already put aside and paid.
 */
export const planUpdateOp = patchOf(
  planInputSchema.pick({
    title: true,
    amount: true,
    currency: true,
    cushionMonths: true,
    deadline: true,
    startMonth: true,
    debtOrder: true,
    note: true
  })
)
  .extend({ type: z.literal('plan.update'), ...seen })
  .strict()

/** A regular income's schedule and terms; switched off or on (the incomes already received stay). */
export const regularIncomeUpdateOp = patchOf(
  regularIncomeCreateOp
    .omit({ type: true })
    .extend({ active: regularIncomeInputSchema.shape.active })
)
  .extend({ type: z.literal('regular-income.update'), ...seen })
  .strict()

/**
 * A regular payment's terms; switched off or on (Vault starts one switched on again from today, as on the computer).
 * Its link and start stay as they are: the phone's copy has neither.
 */
export const subscriptionUpdateOp = patchOf(
  subscriptionFields
    .omit({ startedAt: true, url: true })
    .extend({ active: subscriptionInputSchema.shape.active })
)
  .extend({ type: z.literal('subscription.update'), ...seen })
  .strict()
  .refine((p) => p.amount === undefined || p.amount > 0, {
    error: 'Вкажіть суму більше 0',
    path: ['amount']
  })

/** A field as the phone's snapshot showed it (compared, never written). */
const shown = {
  title: z.string().max(MAX.title * 4),
  amount: z.number(),
  currency: z.string().max(10),
  at: z.number().int(),
  note: z.string().max(MAX.note * 4)
}

export const incomeUpdateOp = patchOf(incomeCreateOp.omit({ type: true }))
  .extend({
    type: z.literal('income.update'),
    id: idSchema,
    base: z.object({ ...shown, kind: z.string().max(40) }).strict()
  })
  .strict()

/** A one-off expense (a regular payment's and a debt's rows change on the computer). */
export const expenseUpdateOp = patchOf(expenseCreateOp.omit({ type: true }))
  .extend({
    type: z.literal('expense.update'),
    id: idSchema,
    base: z.object({ ...shown, category: z.string().max(40) }).strict()
  })
  .strict()

/** Every edit operation, with the record type its section shows. */
export const PHONE_EDIT_OPS = [
  'checklist.update',
  'template.update',
  'client.update',
  'project.update',
  'income.update',
  'regular-income.update',
  'expense.update',
  'subscription.update',
  'debt.update',
  'plan.update',
  'idea.update',
  'note.update',
  'claude.update',
  'library.update',
  'bookmark.update',
  'word.update',
  'question.update',
  'problem.update',
  'event.update',
  'card.update',
  'application.update',
  'stage.update',
  'proposal.update'
] as const

export type PhoneEditOpType = (typeof PHONE_EDIT_OPS)[number]

export const isEditOp = (type: string): type is PhoneEditOpType =>
  (PHONE_EDIT_OPS as readonly string[]).includes(type)

/** The fields an edit carries besides what it changes (a stage names its vacancy to be found by). */
export const EDIT_KEYS = ['type', 'id', 'baseUpdatedAt', 'base', 'applicationId'] as const

/** What an edit changes: its fields without the record, the version it saw and its type. */
export function editPatch(op: Record<string, unknown>): Record<string, unknown> {
  const out = { ...op }
  for (const k of EDIT_KEYS) delete out[k]
  return out
}
