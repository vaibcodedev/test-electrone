/** The schema each form is checked against: its limits, required fields and number ranges (index.ts `rulesOf`). */
import type { z } from 'zod'
import { bookmarkInputSchema } from '@shared/domain/bookmarks'
import { checklistInputSchema } from '@shared/domain/checklists'
import { debtInputSchema } from '@shared/domain/debts'
import { regularIncomeInputSchema } from '@shared/domain/finance'
import { eventInputSchema } from '@shared/domain/calendar'
import { planInputSchema } from '@shared/domain/plans'
import {
  applicationCreateOp,
  bookmarkCreateOp,
  cardCreateOp,
  cardMoveOp,
  checklistCreateOp,
  checklistStartOp,
  claudeCreateOp,
  clientCreateOp,
  debtCreateOp,
  debtEntryOp,
  debtRepayOp,
  expenseCreateOp,
  ideaCreateOp,
  incomeCreateOp,
  libraryCreateOp,
  noteCreateOp,
  planContributeOp,
  planCreateOp,
  problemCreateOp,
  projectCreateOp,
  proposalCreateOp,
  questionCreateOp,
  redflagCreateOp,
  regularIncomeCreateOp,
  regularIncomeReceiveOp,
  stageCreateOp,
  subscriptionCreateOp,
  subscriptionPayOp,
  templateCreateOp,
  webUrl,
  withdrawalCreateOp,
  wordCreateOp
} from '@shared/domain/phone'
import type { OpFormType } from './types'

export const SCHEMA: Record<OpFormType, z.ZodObject> = {
  'checklist.create': checklistCreateOp,
  'checklist.start': checklistStartOp,
  'template.create': templateCreateOp,
  'client.create': clientCreateOp,
  'project.create': projectCreateOp,
  'income.create': incomeCreateOp,
  'regular-income.create': regularIncomeCreateOp,
  'regular-income.receive': regularIncomeReceiveOp,
  'expense.create': expenseCreateOp,
  'subscription.pay': subscriptionPayOp,
  'subscription.create': subscriptionCreateOp,
  'withdrawal.create': withdrawalCreateOp,
  'debt.create': debtCreateOp,
  'debt.repay': debtRepayOp,
  'debt.entry': debtEntryOp,
  'plan.create': planCreateOp,
  'plan.contribute': planContributeOp,
  'idea.create': ideaCreateOp,
  'note.create': noteCreateOp,
  'claude.create': claudeCreateOp,
  'library.create': libraryCreateOp,
  'bookmark.create': bookmarkCreateOp,
  'word.create': wordCreateOp,
  'question.create': questionCreateOp,
  // A change: the limits and the required fields of the record (its schema without defaults is all optional).
  'checklist.update': checklistInputSchema.pick({ title: true, description: true }),
  'template.update': templateCreateOp,
  'client.update': clientCreateOp,
  'project.update': projectCreateOp,
  'income.update': incomeCreateOp,
  'regular-income.update': regularIncomeInputSchema,
  'expense.update': expenseCreateOp,
  'subscription.update': subscriptionCreateOp,
  'debt.update': debtInputSchema,
  'plan.update': planInputSchema,
  'idea.update': ideaCreateOp,
  'note.update': noteCreateOp,
  'claude.update': claudeCreateOp,
  'library.update': libraryCreateOp,
  'bookmark.update': bookmarkInputSchema
    .pick({ title: true, kind: true, notes: true })
    .extend({ url: webUrl }),
  'word.update': wordCreateOp,
  'question.update': questionCreateOp,
  'problem.create': problemCreateOp,
  'problem.update': problemCreateOp,
  // A refined schema: its object for the limits and the required fields.
  'event.create': eventInputSchema,
  'event.update': eventInputSchema,
  'card.create': cardCreateOp,
  'card.update': cardCreateOp,
  'card.move': cardMoveOp,
  'application.create': applicationCreateOp,
  'application.update': applicationCreateOp,
  'stage.create': stageCreateOp,
  'proposal.create': proposalCreateOp,
  'proposal.update': proposalCreateOp,
  'redflag.create': redflagCreateOp
}
