/** Forms of Клієнти й проєкти and of Чек-листи (a run started from a template). */
import { BILLING_AMOUNT_LABEL, CLIENT_STATUS_LABEL } from '@/domains/crm/model/labels'
import { fmtDayFull } from '@/lib/format/format'
import { checklistInputSchema } from '@shared/domain/checklists'
import { BILLING_LABEL, PROJECT_STATUS_LABEL, type BillingType } from '@shared/domain/crm'
import type { FormContext, FormSpec, Option } from './types'
import { CURRENCY_OPTIONS, optionsOf } from './options'

const NO_PLATFORM = 'Без платформи'

const platforms = (ctx: FormContext): Option[] =>
  (ctx.snapshot.inbox?.platforms ?? []).map((p) => ({ value: p.id, label: p.name }))

export const client: FormSpec = {
  op: 'client.create',
  title: 'Новий клієнт',
  submit: 'Додати клієнта',
  initial: () => ({
    name: '',
    company: '',
    email: '',
    phone: '',
    messenger: '',
    website: '',
    country: '',
    status: 'active',
    platformId: null,
    notes: ''
  }),
  fields: () => [
    { name: 'name', label: 'Ім’я', kind: 'text', autoComplete: 'off' },
    { name: 'company', label: 'Компанія', kind: 'text', folded: true },
    { name: 'email', label: 'Email', kind: 'text', type: 'email', folded: true },
    { name: 'phone', label: 'Телефон', kind: 'text', type: 'tel', folded: true },
    {
      name: 'messenger',
      label: 'Месенджер',
      kind: 'text',
      capitalize: 'none',
      placeholder: 'Telegram @нік, WhatsApp…',
      folded: true
    },
    { name: 'website', label: 'Сайт', kind: 'text', type: 'url', folded: true },
    { name: 'country', label: 'Країна', kind: 'text', folded: true },
    {
      name: 'status',
      label: 'Статус клієнта',
      kind: 'choice',
      options: optionsOf(CLIENT_STATUS_LABEL),
      folded: true
    },
    {
      name: 'platformId',
      label: 'Платформа',
      kind: 'choice',
      options: platforms,
      none: NO_PLATFORM,
      nullable: true,
      folded: true
    },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ]
}

const AS_CLIENT = 'Як у клієнта'

export const project: FormSpec = {
  op: 'project.create',
  title: 'Новий проєкт',
  submit: 'Додати проєкт',
  initial: () => ({
    title: '',
    clientId: null,
    description: '',
    status: 'active',
    startAt: null,
    dueAt: null,
    billing: null,
    amount: null,
    currency: null,
    platformId: null
  }),
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    {
      name: 'clientId',
      label: 'Клієнт',
      kind: 'choice',
      options: (ctx) =>
        (ctx.snapshot.sections.clients?.clients ?? []).map((c) => ({
          value: c.id,
          label: c.company ? `${c.name} — ${c.company}` : c.name
        })),
      none: 'Без клієнта',
      nullable: true
    },
    { name: 'description', label: 'Опис', kind: 'area', folded: true },
    {
      name: 'status',
      label: 'Статус проєкту',
      kind: 'choice',
      options: optionsOf(PROJECT_STATUS_LABEL),
      folded: true
    },
    { name: 'startAt', label: 'Початок', kind: 'date', nullable: true, folded: true },
    { name: 'dueAt', label: 'Дедлайн', kind: 'date', nullable: true, folded: true },
    {
      name: 'billing',
      label: 'Оплата',
      kind: 'choice',
      options: optionsOf(BILLING_LABEL),
      none: AS_CLIENT,
      hint: 'Порожні умови беруться з клієнта — як на комп’ютері.',
      folded: true
    },
    {
      name: 'amount',
      label: 'Ставка або ціна',
      kind: 'number',
      unit: (d) => String(d.currency ?? ''),
      hint: (d) => BILLING_AMOUNT_LABEL[d.billing as BillingType] ?? undefined,
      show: (d) => d.billing !== null && d.billing !== 'none',
      folded: true
    },
    {
      name: 'currency',
      label: 'Валюта',
      kind: 'choice',
      options: CURRENCY_OPTIONS,
      none: AS_CLIENT,
      segment: true,
      folded: true
    },
    {
      name: 'platformId',
      label: 'Платформа',
      kind: 'choice',
      options: platforms,
      none: AS_CLIENT,
      folded: true
    }
  ]
}

type Checklist = NonNullable<FormContext['snapshot']['sections']['checklists']>[number]

const templates = (ctx: FormContext): Checklist[] =>
  (ctx.snapshot.sections.checklists ?? []).filter(
    (c) => c.kind === 'template' && c.items.length > 0
  )

const TITLE_MAX = checklistInputSchema.shape.title.maxLength ?? 200

/** «Деплой — 11 грудня»: the run is named after its template and the day, as on the computer. */
export function runTitle(template: string, now: number): string {
  const suffix = ` — ${fmtDayFull(now)}`
  const room = TITLE_MAX - suffix.length
  return (template.length > room ? template.slice(0, room - 1).trimEnd() + '…' : template) + suffix
}

export const checklistCreate: FormSpec = {
  op: 'checklist.create',
  title: 'Новий шаблон чек-листа',
  submit: 'Додати шаблон',
  initial: () => ({ title: '', items: '', description: '' }),
  subtitle: () => 'Пункти — по одному в рядок. Запустити прогін можна зі сторінки шаблону.',
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    {
      name: 'items',
      label: 'Пункти',
      kind: 'area',
      placeholder: 'Кожен пункт з нового рядка',
      required: () => true
    },
    { name: 'description', label: 'Опис', kind: 'area', folded: true }
  ]
}

export const checklistStart: FormSpec = {
  op: 'checklist.start',
  title: 'Запустити прогін',
  submit: 'Запустити',
  initial: (ctx) => {
    const t = templates(ctx).find((x) => x.id === ctx.target)
    return {
      templateId: t?.id ?? null,
      title: t ? runTitle(t.title, ctx.now) : '',
      projectId: null
    }
  },
  derive: (changed, draft, ctx) => {
    if (changed !== 'templateId') return draft
    const t = templates(ctx).find((x) => x.id === draft.templateId)
    return t ? { ...draft, title: runTitle(t.title, ctx.now) } : draft
  },
  unavailable: (ctx) =>
    templates(ctx).length
      ? null
      : 'Шаблонів із пунктами поки немає. Створіть шаблон у Vault на комп’ютері — тут з’явиться «Запустити прогін».',
  subtitle: () => 'Копія шаблону, у якій можна позначати пункти. Шаблон не змінюється.',
  fields: (ctx) => [
    ...(ctx.target
      ? []
      : [
          {
            name: 'templateId',
            label: 'Шаблон',
            kind: 'choice' as const,
            options: templates(ctx).map((t) => ({ value: t.id, label: t.title })),
            required: () => true
          }
        ]),
    { name: 'title', label: 'Назва прогону', kind: 'text' },
    ...(ctx.snapshot.sections.clients?.projects.length
      ? [
          {
            name: 'projectId',
            label: 'Проєкт',
            kind: 'choice' as const,
            options: ctx.snapshot.sections.clients.projects.map((p) => ({
              value: p.id,
              label: p.clientName ? `${p.title} — ${p.clientName}` : p.title
            })),
            none: 'Без проєкту',
            nullable: true
          }
        ]
      : [])
  ],
  fixed: (ctx) => (ctx.target ? { templateId: ctx.target } : {})
}
