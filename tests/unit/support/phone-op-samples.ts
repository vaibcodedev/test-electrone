/**
 * One typical operation of every type the phone sends (a typed table: a new operation type does not compile until it
 * has a sample here). Ids name nothing: the samples are for the schemas and for refusals that come before any lookup.
 */
import type { PhoneOpInput, PhoneOpType } from '@shared/domain/phone/ops'

const AT = new Date(2026, 11, 11, 12).getTime()
const ID = 'rec-1'
const seen = { id: ID, baseUpdatedAt: AT }

type Samples = { [T in PhoneOpType]: Extract<PhoneOpInput, { type: T }> }

export const OP_SAMPLES: Samples = {
  'checklist.create': { type: 'checklist.create', title: 'Деплой', items: 'Тести\nРеліз' },
  'checklist.start': { type: 'checklist.start', templateId: ID, title: 'Деплой' },
  'checklist.tick': { type: 'checklist.tick', run: ID, item: 'item-1', done: true, at: AT },
  'checklist.time': { type: 'checklist.time', id: ID, startedAt: AT - 3_600_000, endedAt: AT },
  'template.create': { type: 'template.create', title: 'Привітання', body: 'Привіт' },
  'client.create': { type: 'client.create', name: 'Bloom', website: 'https://bloom.example' },
  'project.create': { type: 'project.create', title: 'Магазин', amount: 100, currency: 'USD' },
  'project.time': { type: 'project.time', id: ID, startedAt: AT - 3_600_000, endedAt: AT },
  'income.create': { type: 'income.create', title: 'Продаж', amount: 500, at: AT },
  'regular-income.create': {
    type: 'regular-income.create',
    title: 'Зарплата',
    amount: 1000,
    day: 5
  },
  'regular-income.receive': {
    type: 'regular-income.receive',
    id: ID,
    key: '2026-12',
    amount: 1000,
    currency: 'UAH'
  },
  'expense.create': { type: 'expense.create', title: 'Кава', amount: 3, at: AT },
  'subscription.pay': {
    type: 'subscription.pay',
    id: ID,
    month: '2026-12',
    amount: 10,
    currency: 'USD'
  },
  'subscription.create': {
    type: 'subscription.create',
    title: 'Хостинг',
    amount: 10,
    startedAt: AT,
    url: 'https://host.example'
  },
  'withdrawal.create': {
    type: 'withdrawal.create',
    platformId: null,
    amount: 100,
    currency: 'USD',
    fee: 2,
    receivedCurrency: 'UAH',
    rate: 41,
    at: AT
  },
  'debt.create': { type: 'debt.create', title: 'Банк', startBalance: 1000, startAt: AT },
  'debt.repay': { type: 'debt.repay', debtId: ID, amount: 100, at: AT },
  'debt.entry': { type: 'debt.entry', debtId: ID, kind: 'borrow', amount: 100, at: AT },
  'plan.create': {
    type: 'plan.create',
    title: 'Ноутбук',
    amount: 40_000,
    startMonth: '2026-12',
    deadline: '2027-06'
  },
  'plan.contribute': { type: 'plan.contribute', planId: ID, amount: 2000, at: AT },
  'idea.create': { type: 'idea.create', title: 'Ідея' },
  'note.create': { type: 'note.create', title: 'Нотатка', body: 'Текст' },
  'claude.create': {
    type: 'claude.create',
    kind: 'prompt',
    title: 'Промт',
    url: 'https://example.com/p'
  },
  'library.create': {
    type: 'library.create',
    name: 'zod',
    npmUrl: 'https://npmjs.com/zod',
    githubUrl: 'https://github.com/colinhacks/zod',
    docsUrl: 'https://zod.dev'
  },
  'bookmark.create': { type: 'bookmark.create', url: 'https://example.com/a', title: 'A' },
  'word.create': { type: 'word.create', term: 'rollout', translation: 'викатка' },
  'question.create': { type: 'question.create', question: 'Що таке замикання?' },
  'checklist.update': {
    type: 'checklist.update',
    ...seen,
    title: 'Деплой 2',
    items: [{ id: 'item-1', text: 'Тести' }]
  },
  'template.update': { type: 'template.update', ...seen, title: 'Нова назва' },
  'client.update': { type: 'client.update', ...seen, website: 'https://new.example' },
  'project.update': { type: 'project.update', ...seen, amount: 120 },
  'income.update': {
    type: 'income.update',
    id: ID,
    amount: 600,
    base: { title: 'Продаж', amount: 500, currency: 'UAH', at: AT, note: '', kind: 'other' }
  },
  'regular-income.update': { type: 'regular-income.update', ...seen, amount: 1200 },
  'expense.update': {
    type: 'expense.update',
    id: ID,
    amount: 4,
    base: { title: 'Кава', amount: 3, currency: 'UAH', at: AT, note: '', category: 'food' }
  },
  'subscription.update': { type: 'subscription.update', ...seen, amount: 12 },
  'debt.update': { type: 'debt.update', ...seen, title: 'Банк 2' },
  'plan.update': { type: 'plan.update', ...seen, amount: 45_000 },
  'idea.update': { type: 'idea.update', ...seen, title: 'Ідея 2' },
  'note.update': { type: 'note.update', ...seen, body: 'Інший текст' },
  'claude.update': { type: 'claude.update', ...seen, url: 'https://example.com/q' },
  'library.update': { type: 'library.update', ...seen, docsUrl: 'https://zod.dev/v4' },
  'bookmark.update': { type: 'bookmark.update', ...seen, url: 'https://example.com/b' },
  'word.update': { type: 'word.update', ...seen, translation: 'розгортання' },
  'question.update': { type: 'question.update', ...seen, answer: 'Функція з оточенням' },
  'problem.create': {
    type: 'problem.create',
    title: 'Hover на телефоні',
    solution: '@media (hover: hover)'
  },
  'problem.update': { type: 'problem.update', ...seen, resolved: true },
  'event.create': { type: 'event.create', title: 'Дзвінок', startAt: AT + 3_600_000 },
  'event.update': { type: 'event.update', ...seen, remindMinutes: null },
  'card.create': { type: 'card.create', boardId: 'board-1', columnId: 'col-1', title: 'Задача' },
  'card.update': { type: 'card.update', ...seen, priority: 'high' },
  'card.move': { type: 'card.move', id: ID, fromColumnId: 'col-1', columnId: 'col-2' },
  'card.tick': { type: 'card.tick', id: ID, check: 'check-1', done: true },
  'card.subtask': { type: 'card.subtask', id: ID, text: 'Перевірити на телефоні' },
  'application.create': {
    type: 'application.create',
    title: 'Frontend',
    companyName: 'Bloom',
    url: 'https://jobs.example/1'
  },
  'application.update': { type: 'application.update', ...seen, status: 'interview' },
  'stage.create': { type: 'stage.create', applicationId: ID, kind: 'technical', at: AT },
  'stage.update': { type: 'stage.update', ...seen, applicationId: 'app-1', status: 'passed' },
  'company.create': { type: 'company.create', name: 'Bloom', website: 'https://bloom.example' },
  'proposal.create': {
    type: 'proposal.create',
    platformId: 'platform-1',
    jobTitle: 'Shopify store',
    bidAmount: 300,
    jobUrl: 'https://upwork.example/job'
  },
  'proposal.update': { type: 'proposal.update', ...seen, status: 'replied' },
  'redflag.create': { type: 'redflag.create', title: 'Оплата поза платформою', severity: 3 },
  'goal.create': { type: 'goal.create', metric: 'proposals', period: 'week', target: 10 }
}

export const OP_TYPES = Object.keys(OP_SAMPLES) as PhoneOpType[]

/** Fields that name a record of the database: a sample with one of them set is refused on an empty base. */
const NAMING_KEYS = [
  'id',
  'templateId',
  'run',
  'debtId',
  'planId',
  'boardId',
  'applicationId',
  'platformId'
]

/** The sample names a record (so it can't make one on its own). */
export const namesRecord = (t: PhoneOpType): boolean =>
  NAMING_KEYS.some((k) => {
    const v = (OP_SAMPLES[t] as Record<string, unknown>)[k]
    return v !== undefined && v !== null
  })

/** The link fields of each operation that has any: http(s) only. */
export const URL_FIELDS: Partial<Record<PhoneOpType, string[]>> = {
  'client.create': ['website'],
  'claude.create': ['url'],
  'library.create': ['npmUrl', 'githubUrl', 'docsUrl'],
  'bookmark.create': ['url'],
  'subscription.create': ['url'],
  'client.update': ['website'],
  'claude.update': ['url'],
  'library.update': ['docsUrl'],
  'bookmark.update': ['url'],
  'application.create': ['url'],
  'proposal.create': ['jobUrl'],
  'company.create': ['website', 'reviewsUrl']
}
