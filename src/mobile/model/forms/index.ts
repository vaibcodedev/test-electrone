/**
 * Every form of the phone by operation (adding, and «Редагувати» — edit*.ts), which a section's «+» offers, and turning a
 * filled form into an operation.
 */
import { limitsOf, rangesOf, requiredOf, type NumberRange } from '@/lib/form/limits'
import { phoneOpSchema, type PhoneOpInput, type PhoneSection } from '@shared/domain/phone'
import { checklistCreate, checklistStart, client, project } from './clients'
import { debt, debtRepay } from './debts'
import { expense, income, plan, planContribute } from './finance'
import { regularIncome, regularIncomeEdit, regularIncomeReceive, subscriptionPay } from './regular'
import { debtEntry, withdrawal } from './money'
import { subscription, subscriptionEdit } from './subscription'
import { bookmark, claude, idea, library, note, question, template, word } from './records'
import { expenseEdit, debtEdit, incomeEdit, planEdit } from './edit-finance'
import {
  bookmarkEdit,
  checklistEdit,
  claudeEdit,
  clientEdit,
  ideaEdit,
  libraryEdit,
  noteEdit,
  projectEdit,
  questionEdit,
  templateEdit,
  wordEdit
} from './edit-records'
import { card, cardEdit, cardMove, cardSubtask } from './boards'
import { goal, proposal, proposalEdit, redflag } from './freelance'
import { application, applicationEdit, company, stage, stageEdit } from './jobs'
import { event, eventEdit, problem, problemEdit } from './more'
import { SCHEMA } from './schemas'
import type {
  Draft,
  DraftValue,
  FieldSpec,
  FormContext,
  FormSpec,
  OpFormType,
  Option
} from './types'

export type { Draft, DraftValue, FieldSpec, FormContext, FormSpec, OpFormType, Option }

export const FORMS: Record<OpFormType, FormSpec> = {
  'checklist.create': checklistCreate,
  'checklist.start': checklistStart,
  'template.create': template,
  'client.create': client,
  'project.create': project,
  'income.create': income,
  'regular-income.create': regularIncome,
  'regular-income.receive': regularIncomeReceive,
  'expense.create': expense,
  'subscription.pay': subscriptionPay,
  'subscription.create': subscription,
  'withdrawal.create': withdrawal,
  'debt.create': debt,
  'debt.repay': debtRepay,
  'debt.entry': debtEntry,
  'plan.create': plan,
  'plan.contribute': planContribute,
  'idea.create': idea,
  'note.create': note,
  'claude.create': claude,
  'library.create': library,
  'bookmark.create': bookmark,
  'word.create': word,
  'question.create': question,
  'checklist.update': checklistEdit,
  'template.update': templateEdit,
  'client.update': clientEdit,
  'project.update': projectEdit,
  'income.update': incomeEdit,
  'regular-income.update': regularIncomeEdit,
  'expense.update': expenseEdit,
  'subscription.update': subscriptionEdit,
  'debt.update': debtEdit,
  'plan.update': planEdit,
  'idea.update': ideaEdit,
  'note.update': noteEdit,
  'claude.update': claudeEdit,
  'library.update': libraryEdit,
  'bookmark.update': bookmarkEdit,
  'word.update': wordEdit,
  'question.update': questionEdit,
  'problem.create': problem,
  'problem.update': problemEdit,
  'event.create': event,
  'event.update': eventEdit,
  'card.create': card,
  'card.update': cardEdit,
  'card.move': cardMove,
  'card.subtask': cardSubtask,
  'application.create': application,
  'application.update': applicationEdit,
  'stage.create': stage,
  'stage.update': stageEdit,
  'company.create': company,
  'proposal.create': proposal,
  'proposal.update': proposalEdit,
  'redflag.create': redflag,
  'goal.create': goal
}

/**
 * What a section's «+» offers (repayments, contributions, marks and sub-tasks start from their record); none — the
 * section is only read on the phone (the portfolio).
 */
export const SECTION_FORMS: Record<PhoneSection, OpFormType[]> = {
  calendar: ['event.create'],
  boards: ['card.create'],
  checklists: ['checklist.create', 'checklist.start'],
  templates: ['template.create'],
  clients: ['client.create', 'project.create'],
  proposals: ['proposal.create'],
  portfolio: [],
  redflags: ['redflag.create'],
  goals: ['goal.create'],
  jobs: ['application.create', 'company.create'],
  income: ['income.create', 'regular-income.create', 'withdrawal.create'],
  expenses: ['expense.create', 'subscription.create'],
  debts: ['debt.create'],
  plans: ['plan.create'],
  ideas: ['idea.create'],
  notes: ['note.create'],
  claude: ['claude.create'],
  libraries: ['library.create'],
  problems: ['problem.create'],
  bookmarks: ['bookmark.create'],
  english: ['word.create'],
  questions: ['question.create']
}

/** A short name of a form for a switch between the forms of one section. */
export const FORM_SHORT: Partial<Record<OpFormType, string>> = {
  'checklist.create': 'Шаблон',
  'checklist.start': 'Запуск',
  'client.create': 'Клієнт',
  'project.create': 'Проєкт',
  'income.create': 'Разовий',
  'regular-income.create': 'Регулярний',
  'withdrawal.create': 'Виплата',
  'expense.create': 'Разова',
  'subscription.create': 'Регулярний',
  'application.create': 'Вакансія',
  'company.create': 'Компанія'
}

export interface FormRules {
  limits: Partial<Record<string, number>>
  required: Partial<Record<string, true>>
  ranges: Partial<Record<string, NumberRange>>
}

const rules = new Map<OpFormType, FormRules>()

/** The schema's limits, required fields and number ranges — the desktop's, since the schemas are cut from its own. */
export function rulesOf(op: OpFormType): FormRules {
  let out = rules.get(op)
  if (!out) {
    const schema = SCHEMA[op]
    out = { limits: limitsOf(schema), required: requiredOf(schema), ranges: rangesOf(schema) }
    rules.set(op, out)
  }
  return out
}

export const optionList = (
  f: FieldSpec & { kind: 'choice' },
  ctx: FormContext,
  d: Draft
): Option[] => (typeof f.options === 'function' ? f.options(ctx, d) : f.options)

/** The line under a field for the form's values now. */
export const hintOf = (f: FieldSpec, d: Draft): string | undefined =>
  typeof f.hint === 'function' ? f.hint(d) : f.hint

/** The fields shown now (a debt shows those of its kind). */
export const visibleFields = (spec: FormSpec, ctx: FormContext, draft: Draft): FieldSpec[] =>
  spec.fields(ctx).filter((f) => !f.show || f.show(draft))

export const isEmpty = (v: DraftValue | undefined): boolean =>
  v === null || v === undefined || (typeof v === 'string' && !v.trim())

/** The fields a change sends: those that differ from the record's values (all of them when adding). */
function sentFields(spec: FormSpec, ctx: FormContext, draft: Draft): FieldSpec[] {
  const shown = visibleFields(spec, ctx, draft)
  if (!spec.edit) return shown
  const start = spec.initial(ctx)
  return shown.filter((f) => (draft[f.name] ?? null) !== (start[f.name] ?? null))
}

/** A change that changes nothing: nothing to send. */
export const unchanged = (spec: FormSpec, ctx: FormContext, draft: Draft): boolean =>
  !!spec.edit && !sentFields(spec, ctx, draft).length

/** The operation a filled form makes: shown fields only; an empty one is null (nullable) or left to its default. */
export function buildOp(spec: FormSpec, ctx: FormContext, draft: Draft): PhoneOpInput {
  const out: Record<string, unknown> = {}
  for (const f of sentFields(spec, ctx, draft)) {
    const v = draft[f.name]
    if (v === null || v === undefined || (f.kind === 'choice' && v === '')) {
      if (f.nullable) out[f.name] = null
      continue
    }
    out[f.name] = f.kind === 'choice' && f.numeric ? Number(v) : v
  }
  return {
    type: spec.op,
    ...spec.fixed?.(ctx),
    ...(spec.toOp ? spec.toOp(out, draft) : out)
  } as PhoneOpInput
}

/** What the shared schema says about the filled fields (an empty one is the required check's business). */
export function fieldErrors(
  spec: FormSpec,
  ctx: FormContext,
  draft: Draft
): Record<string, string> {
  const parsed = phoneOpSchema.safeParse(buildOp(spec, ctx, draft))
  const out: Record<string, string> = {}
  if (parsed.success) return out
  for (const issue of parsed.error.issues) {
    const name = String(issue.path[0] ?? '')
    if (name && !isEmpty(draft[name]) && !out[name]) out[name] = issue.message
  }
  return out
}

/** The field must be filled: by the schema, or by Vault's rule for this form's values. */
export const isRequired = (op: OpFormType, f: FieldSpec, draft: Draft): boolean =>
  !!rulesOf(op).required[f.name] || !!f.required?.(draft)

/**
 * Required fields still empty, by label: «Заповніть: Назва, Сума». Also an empty field the schema refuses empty
 * (a bookmark's link, a run's template) — the schema says so with a check, not with `.min(1)`.
 */
export function missingOf(spec: FormSpec, ctx: FormContext, draft: Draft): string[] {
  const parsed = phoneOpSchema.safeParse(buildOp(spec, ctx, draft))
  const refused = new Set(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])))
  return visibleFields(spec, ctx, draft)
    .filter((f) => isEmpty(draft[f.name]) && (isRequired(spec.op, f, draft) || refused.has(f.name)))
    .map((f) => f.label)
}
