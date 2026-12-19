/**
 * Forms of «Вакансії»: a new vacancy (the company — a card from the list or the name as text), «Редагувати» it (the
 * status among the rest), a new stage from the vacancy (an interview at a time, a test task by its deadline),
 * «Редагувати» a stage (how it went) and a new company card.
 */
import { blank } from '@/domains/calendar/model/event-form'
import {
  APP_STATUS_LABEL,
  FORMAT_LABEL,
  KIND_OPTIONS,
  STAGE_STATUS_LABEL
} from '@/domains/jobs/model/labels'
import { COMPANY_SIZE_LABEL } from '@shared/domain/jobs'
import { applicationLine } from '../jobs'
import { byVersion, editOf, EDIT_GONE, inList } from './edit'
import { CURRENCY_OPTIONS, currencyUnit, dayOf, optionsOf } from './options'
import type { FormContext, FormSpec } from './types'

type Jobs = NonNullable<FormContext['snapshot']['sections']['jobs']>

const jobsOf = (ctx: FormContext): Jobs | undefined => ctx.snapshot.sections.jobs

export const application: FormSpec = {
  op: 'application.create',
  title: 'Нова вакансія',
  submit: 'Додати вакансію',
  initial: (ctx) => ({
    title: '',
    companyId: null,
    companyName: '',
    status: 'applied',
    url: '',
    appliedAt: dayOf(ctx.now),
    salaryMin: null,
    salaryMax: null,
    currency: 'USD',
    format: 'remote',
    location: '',
    contact: '',
    followUpAt: null,
    notes: ''
  }),
  fields: (ctx) => [
    { name: 'title', label: 'Посада', kind: 'text', placeholder: 'Frontend developer' },
    {
      name: 'companyId',
      label: 'Компанія',
      kind: 'choice',
      options: (jobsOf(ctx)?.companies ?? []).map((c) => ({ value: c.id, label: c.name })),
      none: 'Немає в довіднику',
      nullable: true
    },
    {
      name: 'companyName',
      label: 'Назва компанії',
      kind: 'text',
      show: (d) => !d.companyId,
      hint: 'Картку компанії можна додати й тут: «Додати» › «Компанія».'
    },
    { name: 'status', label: 'Статус', kind: 'choice', options: optionsOf(APP_STATUS_LABEL) },
    { name: 'url', label: 'Посилання', kind: 'text', type: 'url', placeholder: 'https://…' },
    { name: 'appliedAt', label: 'Надіслано', kind: 'date', nullable: true, folded: true },
    {
      name: 'salaryMin',
      label: 'Зарплата від',
      kind: 'number',
      unit: currencyUnit(),
      folded: true
    },
    { name: 'salaryMax', label: 'до', kind: 'number', unit: currencyUnit(), folded: true },
    { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, folded: true },
    {
      name: 'format',
      label: 'Формат',
      kind: 'choice',
      options: optionsOf(FORMAT_LABEL),
      segment: true,
      folded: true
    },
    { name: 'location', label: 'Локація', kind: 'text', folded: true },
    {
      name: 'contact',
      label: 'Контакт',
      kind: 'text',
      placeholder: 'Рекрутер, Telegram…',
      folded: true
    },
    { name: 'followUpAt', label: 'Нагадати про себе', kind: 'date', nullable: true, folded: true },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ]
}

const applicationOf = inList((ctx: FormContext) => jobsOf(ctx)?.applications)

export const applicationEdit = editOf({
  op: 'application.update',
  title: 'Редагувати вакансію',
  from: application,
  find: applicationOf,
  seen: byVersion,
  values: (a) => ({ companyName: a.companyId ? '' : a.company })
})

/** A stage of the vacancy `target`: an interview tomorrow-ish at the next half hour, planned. */
export const stage: FormSpec = {
  op: 'stage.create',
  title: 'Новий етап',
  submit: 'Додати етап',
  initial: (ctx) => ({
    kind: 'screening',
    at: blank(new Date(ctx.now)).startAt,
    deadlineAt: null,
    title: '',
    durationMin: 60,
    status: 'planned',
    location: '',
    interviewers: '',
    notes: ''
  }),
  fields: () => [
    { name: 'kind', label: 'Етап', kind: 'choice', options: KIND_OPTIONS },
    {
      name: 'at',
      label: 'Коли',
      kind: 'date',
      withTime: () => true,
      nullable: true,
      show: (d) => d.kind !== 'test_task'
    },
    {
      name: 'deadlineAt',
      label: 'Здати до',
      kind: 'date',
      withTime: () => true,
      nullable: true,
      show: (d) => d.kind === 'test_task'
    },
    {
      name: 'location',
      label: 'Де',
      kind: 'text',
      placeholder: 'Посилання на дзвінок або адреса',
      capitalize: 'none'
    },
    { name: 'title', label: 'Назва', kind: 'text', folded: true },
    {
      name: 'durationMin',
      label: 'Тривалість, хв',
      kind: 'number',
      integer: true,
      show: (d) => d.kind !== 'test_task',
      folded: true
    },
    {
      name: 'status',
      label: 'Статус',
      kind: 'choice',
      options: optionsOf(STAGE_STATUS_LABEL),
      folded: true
    },
    { name: 'interviewers', label: 'Інтерв’юери', kind: 'text', folded: true },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ],
  fixed: (ctx) => ({ applicationId: ctx.target }),
  subtitle: (ctx) => {
    const a = applicationOf(ctx)
    return a ? `${applicationLine(a)} · час Vault поставить у календар` : null
  },
  unavailable: (ctx) => (applicationOf(ctx) ? null : EDIT_GONE)
}

type Stage = Jobs['stages'][number]

const stageOf = inList((ctx: FormContext) => jobsOf(ctx)?.stages)

/** «Редагувати» a stage (`target` — its id): its status after the interview, a new time; Vault moves the calendar. */
export const stageEdit = editOf<Stage>({
  op: 'stage.update',
  title: 'Редагувати етап',
  from: stage,
  find: stageOf,
  seen: (s) => ({ baseUpdatedAt: s.updatedAt, applicationId: s.applicationId }),
  subtitle: (ctx) => {
    const s = stageOf(ctx)
    const a = s && jobsOf(ctx)?.applications.find((x) => x.id === s.applicationId)
    return a ? applicationLine(a) : null
  }
})

/** A company card of the list the vacancy form offers: the name, the site and what is known of it. */
export const company: FormSpec = {
  op: 'company.create',
  title: 'Нова компанія',
  submit: 'Додати компанію',
  initial: () => ({
    name: '',
    website: '',
    stack: '',
    size: null,
    location: '',
    contacts: '',
    reviewsUrl: '',
    notes: ''
  }),
  fields: () => [
    { name: 'name', label: 'Назва', kind: 'text', placeholder: 'Bloom' },
    { name: 'website', label: 'Сайт', kind: 'text', type: 'url', placeholder: 'https://…' },
    { name: 'stack', label: 'Стек', kind: 'text', placeholder: 'React, Node.js', folded: true },
    {
      name: 'size',
      label: 'Розмір',
      kind: 'choice',
      options: optionsOf(COMPANY_SIZE_LABEL),
      none: 'Не вказано',
      folded: true
    },
    { name: 'location', label: 'Локація', kind: 'text', folded: true },
    {
      name: 'contacts',
      label: 'Контакти',
      kind: 'text',
      placeholder: 'Рекрутер, Telegram…',
      folded: true
    },
    {
      name: 'reviewsUrl',
      label: 'Відгуки про компанію',
      kind: 'text',
      type: 'url',
      placeholder: 'DOU, Glassdoor…',
      folded: true
    },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ],
  subtitle: () => 'Компанію одразу можна вибрати у вакансії, щойно Vault її збереже.'
}
