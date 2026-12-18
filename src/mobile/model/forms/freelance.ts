/**
 * Forms of «Фриланс»: a new proposal (the platform, the client, the job, the bid, the letter), «Редагувати» it (its
 * status among the rest) and a new red flag. Goals and the portfolio change on the computer.
 */
import { SEVERITY_LABEL } from '@/domains/freelance/model/labels'
import { BID_TYPE_LABEL, PROPOSAL_STATUS_LABEL } from '@/domains/freelance/model/proposal-labels'
import { byVersion, editOf, inList } from './edit'
import { optionsOf } from './options'
import type { Draft, FieldSpec, FormContext, FormSpec } from './types'

type Proposals = NonNullable<FormContext['snapshot']['sections']['proposals']>

const proposalsOf = (ctx: FormContext): Proposals | undefined => ctx.snapshot.sections.proposals

/** The bid's currency is its platform's (the one chosen, or the changed proposal's). */
const bidUnit =
  (ctx: FormContext) =>
  (d: Draft): string => {
    const platform = d.platformId ?? proposalOf(ctx)?.platformId
    return proposalsOf(ctx)?.platforms.find((p) => p.id === platform)?.currency ?? ''
  }

const proposalFields = (ctx: FormContext): FieldSpec[] => [
  { name: 'jobTitle', label: 'Вакансія', kind: 'text', placeholder: 'Назва з платформи' },
  { name: 'clientName', label: 'Клієнт', kind: 'text' },
  {
    name: 'bidType',
    label: 'Ставка',
    kind: 'choice',
    options: optionsOf(BID_TYPE_LABEL),
    segment: true
  },
  {
    name: 'bidAmount',
    label: 'Сума',
    kind: 'number',
    unit: (d) => {
      const c = bidUnit(ctx)(d)
      return d.bidType === 'hourly' && c ? `${c}/год` : c
    }
  },
  { name: 'coverLetter', label: 'Супровідний лист', kind: 'area' },
  { name: 'status', label: 'Статус', kind: 'choice', options: optionsOf(PROPOSAL_STATUS_LABEL) },
  { name: 'jobUrl', label: 'Посилання', kind: 'text', type: 'url', folded: true },
  { name: 'niche', label: 'Ніша', kind: 'text', placeholder: 'Next.js, верстка…', folded: true },
  { name: 'sentAt', label: 'Надіслано', kind: 'date', nullable: true, folded: true },
  { name: 'clientCountry', label: 'Країна клієнта', kind: 'text', folded: true },
  { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
]

export const proposal: FormSpec = {
  op: 'proposal.create',
  title: 'Новий відгук',
  submit: 'Додати відгук',
  initial: (ctx) => ({
    platformId: proposalsOf(ctx)?.platforms[0]?.id ?? null,
    jobTitle: '',
    clientName: '',
    bidType: 'fixed',
    bidAmount: null,
    coverLetter: '',
    status: 'sent',
    jobUrl: '',
    niche: '',
    sentAt: null,
    clientCountry: '',
    notes: ''
  }),
  unavailable: (ctx) =>
    proposalsOf(ctx)?.platforms.length
      ? null
      : 'Платформ поки немає — додайте платформу у Vault на комп’ютері.',
  fields: (ctx) => [
    {
      name: 'platformId',
      label: 'Платформа',
      kind: 'choice',
      options: (proposalsOf(ctx)?.platforms ?? []).map((p) => ({ value: p.id, label: p.name }))
    },
    ...proposalFields(ctx)
  ]
}

const proposalOf = inList((ctx: FormContext) => proposalsOf(ctx)?.items)

export const proposalEdit = editOf({
  op: 'proposal.update',
  title: 'Редагувати відгук',
  from: proposal,
  find: proposalOf,
  seen: byVersion,
  fields: proposalFields,
  subtitle: () => 'Платформа відгуку не змінюється.'
})

export const redflag: FormSpec = {
  op: 'redflag.create',
  title: 'Новий червоний прапорець',
  submit: 'Додати прапорець',
  initial: () => ({ title: '', signs: '', action: '', severity: '2' }),
  fields: () => [
    {
      name: 'title',
      label: 'Назва',
      kind: 'text',
      placeholder: 'Просить працювати поза платформою'
    },
    {
      name: 'severity',
      label: 'Наскільки серйозно',
      kind: 'choice',
      options: optionsOf(SEVERITY_LABEL),
      numeric: true,
      segment: true
    },
    { name: 'signs', label: 'Як розпізнати', kind: 'area' },
    { name: 'action', label: 'Що робити', kind: 'area' }
  ]
}
