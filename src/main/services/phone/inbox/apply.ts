/**
 * One operation from the phone → the module that owns it. Refused (UserError with a reason for the phone) when its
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
  'expense.create': ['project'],
  'debt.create': ['debt'],
  'debt.repay': ['debt'],
  'plan.create': ['finplan'],
  'plan.contribute': ['finplan'],
  'idea.create': ['idea'],
  'note.create': ['note'],
  'claude.create': ['claude'],
  'library.create': ['library'],
  'bookmark.create': ['bookmark'],
  'word.create': ['word'],
  'question.create': ['question']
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
    case 'expense.create':
      return createExpense(ctx, op)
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
  }
}
