/**
 * What the phone sends to Vault through the inbox: an InboxItem (sealed by inbox-crypto.ts) carrying one operation.
 * Vault checks it with these same schemas (the phone is untrusted there), applies it through the module's own create
 * path and answers with an InboxResult. Operations only add (and tick checklist items) — never edit or delete.
 *
 * A newer phone app may send an operation an older Vault doesn't know: Vault refuses it with a reason («оновіть Vault»)
 * instead of failing the whole inbox.
 */
import { z } from 'zod'
import { idSchema, timestampSchema } from '../common'
import {
  debtCreateOp,
  debtRepayOp,
  expenseCreateOp,
  incomeCreateOp,
  planContributeOp,
  planCreateOp
} from './ops-finance'
import {
  bookmarkCreateOp,
  checklistCreateOp,
  checklistStartOp,
  checklistTickOp,
  claudeCreateOp,
  clientCreateOp,
  ideaCreateOp,
  libraryCreateOp,
  noteCreateOp,
  projectCreateOp,
  questionCreateOp,
  templateCreateOp,
  wordCreateOp
} from './ops-records'
import { checklistTimeOp, projectTimeOp } from './ops-time'
import { PHONE_PROTOCOL } from './protocol'
import type { PhoneSection } from './snapshot'

export const phoneOpSchema = z.discriminatedUnion('type', [
  checklistCreateOp,
  checklistStartOp,
  checklistTickOp,
  checklistTimeOp,
  templateCreateOp,
  clientCreateOp,
  projectCreateOp,
  projectTimeOp,
  incomeCreateOp,
  expenseCreateOp,
  debtCreateOp,
  debtRepayOp,
  planCreateOp,
  planContributeOp,
  ideaCreateOp,
  noteCreateOp,
  claudeCreateOp,
  libraryCreateOp,
  bookmarkCreateOp,
  wordCreateOp,
  questionCreateOp
])

/** An operation as the forms fill it (defaults may be left out). */
export type PhoneOpInput = z.input<typeof phoneOpSchema>
/** An operation after the schema: what Vault applies. */
export type PhoneOp = z.output<typeof phoneOpSchema>
export type PhoneOpType = PhoneOp['type']
export type PhoneOpOf<T extends PhoneOpType> = Extract<PhoneOp, { type: T }>

/** The section an operation belongs to: Vault refuses it while that section is not sent to the phone. */
export const PHONE_OP_SECTION: Record<PhoneOpType, PhoneSection> = {
  'checklist.create': 'checklists',
  'checklist.start': 'checklists',
  'checklist.tick': 'checklists',
  'checklist.time': 'checklists',
  'template.create': 'templates',
  'client.create': 'clients',
  'project.create': 'clients',
  'project.time': 'clients',
  'income.create': 'income',
  'expense.create': 'expenses',
  'debt.create': 'debts',
  'debt.repay': 'debts',
  'plan.create': 'plans',
  'plan.contribute': 'plans',
  'idea.create': 'ideas',
  'note.create': 'notes',
  'claude.create': 'claude',
  'library.create': 'libraries',
  'bookmark.create': 'bookmarks',
  'word.create': 'english',
  'question.create': 'questions'
}

/** How the phone names a waiting or refused operation. */
export const PHONE_OP_LABEL: Record<PhoneOpType, string> = {
  'checklist.create': 'Новий шаблон чек-листа',
  'checklist.start': 'Запуск чек-листа',
  'checklist.tick': 'Позначка в чек-листі',
  'checklist.time': 'Час на чек-листі',
  'template.create': 'Новий шаблон',
  'client.create': 'Новий клієнт',
  'project.create': 'Новий проєкт',
  'project.time': 'Час на проєкті',
  'income.create': 'Дохід',
  'expense.create': 'Витрата',
  'debt.create': 'Новий борг',
  'debt.repay': 'Погашення боргу',
  'plan.create': 'Новий фінплан',
  'plan.contribute': 'Відкладено на фінплан',
  'idea.create': 'Нова ідея',
  'note.create': 'Нова нотатка',
  'claude.create': 'Запис у ШІ-базі',
  'library.create': 'Нова бібліотека',
  'bookmark.create': 'Нова закладка',
  'word.create': 'Нове слово',
  'question.create': 'Нове питання'
}

/** A line that says which record it is (titles, names, a link), or '' — the label alone. */
export function phoneOpTitle(op: PhoneOpInput): string {
  switch (op.type) {
    case 'client.create':
    case 'library.create':
      return op.name
    case 'word.create':
      return op.term
    case 'question.create':
      return op.question
    case 'bookmark.create':
      return op.title || op.url
    case 'checklist.tick':
    case 'checklist.time':
    case 'project.time':
    case 'debt.repay':
    case 'plan.contribute':
      return ''
    default:
      return op.title
  }
}

export const INBOX_ITEM_FORMAT = 'vault-phone-inbox-item'

/** What the phone seals: the operation, its id (the inbox item's id) and when it was made on the phone. */
export const inboxItemSchema = z.object({
  format: z.literal(INBOX_ITEM_FORMAT),
  protocol: z.literal(PHONE_PROTOCOL),
  id: idSchema,
  createdAt: timestampSchema,
  op: phoneOpSchema
})
export type InboxItem = z.output<typeof inboxItemSchema>
export type InboxItemInput = z.input<typeof inboxItemSchema>

/**
 * Vault's answer, sealed for the phone. `message` — for a person: why it was refused, or a remark on an applied one
 * («Уже є в Закладках»); null — nothing to say.
 */
export const inboxResultSchema = z.object({
  state: z.enum(['applied', 'rejected']),
  message: z.string().max(500).nullable(),
  at: timestampSchema,
  /**
   * What was made (applied only): `type` — an entity type («checklist» for a started run, «idea»…) or a finance
   * record's kind; the phone finds it in the next snapshot by `id`. Absent in answers to refused items.
   */
  ref: z
    .object({ type: z.string().max(40), id: idSchema })
    .nullable()
    .optional()
})
export type InboxResult = z.output<typeof inboxResultSchema>
