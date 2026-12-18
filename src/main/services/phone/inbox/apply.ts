/**
 * One operation from the phone → the module that owns it (adding — apply-*.ts, changing — apply-edit*.ts). Refused (UserError with a reason for the phone) when its
 * section is not sent to the phone: what the person switched off there can't be written from there either.
 */
import type { EntityType } from '@shared/entity-types'
import { PHONE_OP_SECTION, type PhoneOp, type PhoneOpType } from '@shared/domain/phone/ops'
import { PHONE_SECTION_LABEL, type PhoneSection } from '@shared/domain/phone/snapshot'
import { UserError } from '../../../core/util'
import { createChecklist, startRun, tickRun } from './apply-checklists'
import { addTime } from './apply-time'
import {
  contribute,
  createDebt,
  createExpense,
  createIncome,
  createPlan,
  repayDebt
} from './apply-finance'
import {
  createBookmark,
  createClaude,
  createClient,
  createIdea,
  createLibrary,
  createNote,
  createProject,
  createQuestion,
  createTemplate,
  createWord
} from './apply-records'
import {
  editBookmark,
  editChecklist,
  editClaude,
  editClient,
  editIdea,
  editLibrary,
  editNote,
  editProject,
  editQuestion,
  editTemplate,
  editWord
} from './apply-edit'
import { editDebt, editExpense, editIncome, editPlan } from './apply-edit-finance'
import {
  createRegularIncome,
  editRegularIncome,
  paySubscription,
  receiveRegularIncome
} from './apply-regular'
import { createProblem, editProblem } from './apply-more'
import { addDebtEntry, createSubscription, createWithdrawal, editSubscription } from './apply-money'
import type { Applied, ApplyContext } from './types'

/** What the windows reload after an operation (the same types the app's own writes announce). */
export const CHANGED: Record<PhoneOpType, EntityType[]> = {
  'checklist.create': ['checklist'],
  'checklist.start': ['checklist'],
  'checklist.tick': ['checklist'],
  'checklist.time': ['checklist'],
  'template.create': ['template'],
  'client.create': ['client'],
  'project.create': ['project'],
  'project.time': ['project'],
  'income.create': ['project'],
  'regular-income.create': ['project'],
  'regular-income.receive': ['project'],
  'expense.create': ['project'],
  'subscription.pay': ['project'],
  'subscription.create': ['project'],
  'withdrawal.create': ['project'],
  'debt.create': ['debt'],
  'debt.repay': ['debt'],
  'debt.entry': ['debt'],
  'plan.create': ['finplan'],
  'plan.contribute': ['finplan'],
  'idea.create': ['idea'],
  'note.create': ['note'],
  'claude.create': ['claude'],
  'library.create': ['library'],
  'bookmark.create': ['bookmark'],
  'word.create': ['word'],
  'question.create': ['question'],
  'checklist.update': ['checklist'],
  'template.update': ['template'],
  'client.update': ['client'],
  'project.update': ['project'],
  'income.update': ['project'],
  'regular-income.update': ['project'],
  'expense.update': ['project'],
  'subscription.update': ['project'],
  'debt.update': ['debt'],
  'plan.update': ['finplan'],
  'idea.update': ['idea'],
  'note.update': ['note'],
  'claude.update': ['claude'],
  'library.update': ['library'],
  'bookmark.update': ['bookmark'],
  'word.update': ['word'],
  'question.update': ['question'],
  'problem.create': ['problem'],
  'problem.update': ['problem']
}

export const sectionOff = (section: PhoneSection): string =>
  `Розділ «${PHONE_SECTION_LABEL[section]}» не надсилається на телефон — увімкніть його в Налаштуваннях › Телефон`

export async function applyOp(
  ctx: ApplyContext,
  op: PhoneOp,
  sections: readonly PhoneSection[]
): Promise<Applied> {
  const section = PHONE_OP_SECTION[op.type]
  if (!sections.includes(section)) throw new UserError(sectionOff(section))
  switch (op.type) {
    case 'checklist.create':
      return createChecklist(ctx, op)
    case 'checklist.start':
      return startRun(ctx, op)
    case 'checklist.tick':
      return tickRun(ctx, op)
    case 'checklist.time':
    case 'project.time':
      return addTime(ctx, op)
    case 'template.create':
      return createTemplate(ctx, op)
    case 'client.create':
      return createClient(ctx, op)
    case 'project.create':
      return createProject(ctx, op)
    case 'income.create':
      return createIncome(ctx, op)
    case 'regular-income.create':
      return createRegularIncome(ctx, op)
    case 'regular-income.receive':
      return receiveRegularIncome(ctx, op)
    case 'expense.create':
      return createExpense(ctx, op)
    case 'subscription.pay':
      return paySubscription(ctx, op)
    case 'subscription.create':
      return createSubscription(ctx, op)
    case 'subscription.update':
      return editSubscription(ctx, op)
    case 'withdrawal.create':
      return createWithdrawal(ctx, op)
    case 'debt.entry':
      return addDebtEntry(ctx, op)
    case 'debt.create':
      return createDebt(ctx, op)
    case 'debt.repay':
      return repayDebt(ctx, op)
    case 'plan.create':
      return createPlan(ctx, op)
    case 'plan.contribute':
      return contribute(ctx, op)
    case 'idea.create':
      return createIdea(ctx, op)
    case 'note.create':
      return createNote(ctx, op)
    case 'claude.create':
      return createClaude(ctx, op)
    case 'library.create':
      return createLibrary(ctx, op)
    case 'bookmark.create':
      return createBookmark(ctx, op)
    case 'word.create':
      return createWord(ctx, op)
    case 'question.create':
      return createQuestion(ctx, op)
    case 'checklist.update':
      return editChecklist(ctx, op)
    case 'template.update':
      return editTemplate(ctx, op)
    case 'client.update':
      return editClient(ctx, op)
    case 'project.update':
      return editProject(ctx, op)
    case 'income.update':
      return editIncome(ctx, op)
    case 'regular-income.update':
      return editRegularIncome(ctx, op)
    case 'expense.update':
      return editExpense(ctx, op)
    case 'debt.update':
      return editDebt(ctx, op)
    case 'plan.update':
      return editPlan(ctx, op)
    case 'idea.update':
      return editIdea(ctx, op)
    case 'note.update':
      return editNote(ctx, op)
    case 'claude.update':
      return editClaude(ctx, op)
    case 'library.update':
      return editLibrary(ctx, op)
    case 'bookmark.update':
      return editBookmark(ctx, op)
    case 'word.update':
      return editWord(ctx, op)
    case 'question.update':
      return editQuestion(ctx, op)
    case 'problem.create':
      return createProblem(ctx, op)
    case 'problem.update':
      return editProblem(ctx, op)
  }
}
