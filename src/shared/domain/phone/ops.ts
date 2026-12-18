/**
 * What the phone sends to Vault through the inbox: an InboxItem (sealed by inbox-crypto.ts) carrying one operation.
 * Vault checks it with these same schemas (the phone is untrusted there), applies it through the module's own create
 * or update path and answers with an InboxResult. Operations add, change records the phone was sent (ops-edit.ts) and
 * tick checklist items — never delete.
 *
 * A newer phone app may send an operation an older Vault doesn't know: Vault refuses it with a reason («оновіть Vault»)
 * instead of failing the whole inbox.
 */
import { z } from 'zod'
import { idSchema, timestampSchema } from '../common'
import {
  debtCreateOp,
  debtEntryOp,
  debtRepayOp,
  expenseCreateOp,
  incomeCreateOp,
  planContributeOp,
  planCreateOp,
  regularIncomeCreateOp,
  regularIncomeReceiveOp,
  subscriptionCreateOp,
  subscriptionPayOp,
  withdrawalCreateOp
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
import {
  bookmarkUpdateOp,
  checklistUpdateOp,
  claudeUpdateOp,
  clientUpdateOp,
  debtUpdateOp,
  expenseUpdateOp,
  ideaUpdateOp,
  incomeUpdateOp,
  libraryUpdateOp,
  noteUpdateOp,
  planUpdateOp,
  projectUpdateOp,
  questionUpdateOp,
  regularIncomeUpdateOp,
  subscriptionUpdateOp,
  templateUpdateOp,
  wordUpdateOp
} from './ops-edit'
import { isMoreOp, MORE_OP_LABEL, MORE_OP_SECTION, MORE_OPS, moreOpTitle } from './ops-more'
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
  regularIncomeCreateOp,
  regularIncomeReceiveOp,
  expenseCreateOp,
  subscriptionPayOp,
  subscriptionCreateOp,
  withdrawalCreateOp,
  debtCreateOp,
  debtRepayOp,
  debtEntryOp,
  planCreateOp,
  planContributeOp,
  ideaCreateOp,
  noteCreateOp,
  claudeCreateOp,
  libraryCreateOp,
  bookmarkCreateOp,
  wordCreateOp,
  questionCreateOp,
  checklistUpdateOp,
  templateUpdateOp,
  clientUpdateOp,
  projectUpdateOp,
  incomeUpdateOp,
  regularIncomeUpdateOp,
  expenseUpdateOp,
  subscriptionUpdateOp,
  debtUpdateOp,
  planUpdateOp,
  ideaUpdateOp,
  noteUpdateOp,
  claudeUpdateOp,
  libraryUpdateOp,
  bookmarkUpdateOp,
  wordUpdateOp,
  questionUpdateOp,
  ...MORE_OPS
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
  'regular-income.create': 'income',
  'regular-income.receive': 'income',
  'expense.create': 'expenses',
  'subscription.pay': 'expenses',
  'subscription.create': 'expenses',
  'withdrawal.create': 'income',
  'debt.create': 'debts',
  'debt.repay': 'debts',
  'debt.entry': 'debts',
  'plan.create': 'plans',
  'plan.contribute': 'plans',
  'idea.create': 'ideas',
  'note.create': 'notes',
  'claude.create': 'claude',
  'library.create': 'libraries',
  'bookmark.create': 'bookmarks',
  'word.create': 'english',
  'question.create': 'questions',
  'checklist.update': 'checklists',
  'template.update': 'templates',
  'client.update': 'clients',
  'project.update': 'clients',
  'income.update': 'income',
  'regular-income.update': 'income',
  'expense.update': 'expenses',
  'subscription.update': 'expenses',
  'debt.update': 'debts',
  'plan.update': 'plans',
  'idea.update': 'ideas',
  'note.update': 'notes',
  'claude.update': 'claude',
  'library.update': 'libraries',
  'bookmark.update': 'bookmarks',
  'word.update': 'english',
  'question.update': 'questions',
  ...MORE_OP_SECTION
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
  'regular-income.create': 'Новий регулярний дохід',
  'regular-income.receive': 'Позначка «Отримано»',
  'expense.create': 'Витрата',
  'subscription.pay': 'Позначка «Оплачено»',
  'subscription.create': 'Новий регулярний платіж',
  'withdrawal.create': 'Виплата з платформи',
  'debt.create': 'Новий борг',
  'debt.repay': 'Погашення боргу',
  'debt.entry': 'Запис в історії боргу',
  'plan.create': 'Новий фінплан',
  'plan.contribute': 'Відкладено на фінплан',
  'idea.create': 'Нова ідея',
  'note.create': 'Нова нотатка',
  'claude.create': 'Запис у ШІ-базі',
  'library.create': 'Нова бібліотека',
  'bookmark.create': 'Нова закладка',
  'word.create': 'Нове слово',
  'question.create': 'Нове питання',
  'checklist.update': 'Зміна шаблону чек-листа',
  'template.update': 'Зміна шаблону',
  'client.update': 'Зміна клієнта',
  'project.update': 'Зміна проєкту',
  'income.update': 'Зміна доходу',
  'regular-income.update': 'Зміна регулярного доходу',
  'expense.update': 'Зміна витрати',
  'subscription.update': 'Зміна регулярного платежу',
  'debt.update': 'Зміна боргу',
  'plan.update': 'Зміна фінплану',
  'idea.update': 'Зміна ідеї',
  'note.update': 'Зміна нотатки',
  'claude.update': 'Зміна запису ШІ-бази',
  'library.update': 'Зміна бібліотеки',
  'bookmark.update': 'Зміна закладки',
  'word.update': 'Зміна слова',
  'question.update': 'Зміна питання',
  ...MORE_OP_LABEL
}

/** A line that says which record it is (titles, names, a link), or '' — the label alone. */
export function phoneOpTitle(op: PhoneOpInput): string {
  if (isMoreOp(op)) return moreOpTitle(op)
  switch (op.type) {
    case 'client.create':
    case 'library.create':
      return op.name
    case 'client.update':
    case 'library.update':
      return op.name ?? ''
    case 'word.create':
      return op.term
    case 'word.update':
      return op.term ?? ''
    case 'question.create':
      return op.question
    case 'question.update':
      return op.question ?? ''
    case 'bookmark.create':
      return op.title || op.url
    case 'checklist.update':
    case 'template.update':
    case 'project.update':
    case 'income.update':
    case 'regular-income.update':
    case 'expense.update':
    case 'subscription.update':
    case 'debt.update':
    case 'plan.update':
    case 'idea.update':
    case 'note.update':
    case 'claude.update':
    case 'bookmark.update':
      return op.title ?? ''
    case 'checklist.tick':
    case 'checklist.time':
    case 'project.time':
    case 'debt.repay':
    case 'debt.entry':
    case 'withdrawal.create':
    case 'plan.contribute':
    case 'regular-income.receive':
    case 'subscription.pay':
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
