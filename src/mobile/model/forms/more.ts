/** Forms of the sections the phone got later (Проблеми…): adding, and «Редагувати» from the same fields. */
import {
  blank,
  convert,
  RECURRENCE_LABEL,
  REMINDERS,
  SECOND_REMINDERS
} from '@/domains/calendar/model/event-form'
import { byVersion, editOf, inList } from './edit'
import { optionsOf } from './options'
import type { DraftValue, FormContext, FormSpec } from './types'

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

const REMIND = REMINDERS.filter((r) => r.value !== 'none')
const REMIND2 = SECOND_REMINDERS.filter((r) => r.value !== 'none')
const REMIND_HINT = 'Нагадає Vault на комп’ютері — телефон не дзвонить.'

/** An event as the desktop's dialog asks it: the start rounded up to the next half hour, a reminder 15 minutes before. */
export const event: FormSpec = {
  op: 'event.create',
  title: 'Нова подія',
  submit: 'Додати подію',
  initial: (ctx) => ({
    title: '',
    allDay: false,
    startAt: blank(new Date(ctx.now)).startAt,
    endAt: null,
    remindMinutes: '15',
    remind2Minutes: null,
    recurrence: 'none',
    description: ''
  }),
  // «Увесь день» drops the time (midnight); back — 10:00, as on the computer.
  derive: (changed, draft) => {
    if (changed !== 'allDay') return draft
    const allDay = draft.allDay === true
    const at = (v: DraftValue | undefined): number | null =>
      convert(typeof v === 'number' ? v : null, allDay)
    return { ...draft, startAt: at(draft.startAt), endAt: at(draft.endAt) }
  },
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    { name: 'allDay', label: 'Увесь день', kind: 'switch' },
    { name: 'startAt', label: 'Початок', kind: 'date', withTime: (d) => d.allDay !== true },
    {
      name: 'endAt',
      label: 'Кінець',
      kind: 'date',
      withTime: (d) => d.allDay !== true,
      nullable: true,
      folded: true
    },
    {
      name: 'remindMinutes',
      label: 'Нагадування',
      kind: 'choice',
      options: REMIND,
      none: 'Без нагадування',
      nullable: true,
      numeric: true,
      hint: REMIND_HINT
    },
    {
      name: 'remind2Minutes',
      label: 'Друге нагадування',
      kind: 'choice',
      options: REMIND2,
      none: 'Без другого нагадування',
      nullable: true,
      numeric: true,
      folded: true
    },
    {
      name: 'recurrence',
      label: 'Повторення',
      kind: 'choice',
      options: optionsOf(RECURRENCE_LABEL),
      folded: true
    },
    { name: 'description', label: 'Опис', kind: 'area', folded: true }
  ]
}

type CalendarEvent = NonNullable<FormContext['snapshot']['sections']['calendar']>['events'][number]

const eventOf = inList((ctx: FormContext) => S(ctx).calendar?.events)

export const eventEdit = editOf<CalendarEvent>({
  op: 'event.update',
  title: 'Редагувати подію',
  from: event,
  find: eventOf,
  seen: byVersion,
  subtitle: (ctx) =>
    eventOf(ctx)?.recurrence !== 'none' ? 'Зміна стосується всіх повторень події.' : null
})
