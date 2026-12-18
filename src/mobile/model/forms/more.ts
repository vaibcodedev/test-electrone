/** Forms of the sections the phone got later (Проблеми…): adding, and «Редагувати» from the same fields. */
import { byVersion, editOf, inList } from './edit'
import type { FormContext, FormSpec } from './types'

const S = (ctx: FormContext): FormContext['snapshot']['sections'] => ctx.snapshot.sections

/**
 * A problem written down quickly: its name and the solution. «Вирішено» turns on once a solution is written (it can
 * be turned off again); never off by itself.
 */
export const problem: FormSpec = {
  op: 'problem.create',
  title: 'Нова проблема',
  submit: 'Додати проблему',
  initial: () => ({
    title: '',
    solution: '',
    resolved: false,
    context: '',
    cause: '',
    errorText: ''
  }),
  derive: (changed, draft) =>
    changed === 'solution' && !draft.resolved && String(draft.solution ?? '').trim()
      ? { ...draft, resolved: true }
      : draft,
  fields: () => [
    {
      name: 'title',
      label: 'Назва',
      kind: 'text',
      placeholder: 'Як прибрати hover на телефоні'
    },
    {
      name: 'solution',
      label: 'Рішення',
      kind: 'area',
      placeholder: 'Що допомогло: кроки, команди, код'
    },
    {
      name: 'resolved',
      label: 'Вирішено',
      kind: 'switch',
      hint: 'Вимкніть, якщо рішення ще шукаєте.'
    },
    {
      name: 'context',
      label: 'Де',
      kind: 'text',
      placeholder: 'Electron, Tailwind, iOS Safari',
      folded: true
    },
    {
      name: 'cause',
      label: 'Чому так',
      kind: 'area',
      placeholder: 'Чому так сталося',
      folded: true
    },
    {
      name: 'errorText',
      label: 'Текст помилки',
      kind: 'area',
      lang: 'en',
      folded: true
    }
  ]
}

const problemOf = inList((ctx: FormContext) => S(ctx).problems)

export const problemEdit = editOf({
  op: 'problem.update',
  title: 'Редагувати проблему',
  from: problem,
  find: problemOf,
  seen: byVersion
})
