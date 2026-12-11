/** The phone's filter rows: the same controls, defaults and narrowing as the sections' pages in Vault. */
import { describe, expect, it } from 'vitest'
import type { SnapshotSections } from '@shared/domain/phone/snapshot'
import {
  filterSection,
  NO_FILTERS,
  resetFilters,
  setFilter,
  type Control,
  type FilterState
} from '../../src/mobile/model/filters'
import { sectionView } from '../../src/mobile/model/sections'

const T = new Date(2026, 11, 10).getTime()
const NOV = new Date(2026, 10, 5).getTime()

const idea = (id: string, status: string, tags: string[], favorite?: boolean): object => ({
  id,
  updatedAt: T,
  tags,
  favorite,
  title: `Ідея ${id}`,
  body: id === 'i3' ? 'про Shopify' : '',
  status,
  impact: 0
})

const month = (m: string): object => ({
  month: m,
  incomeTotal: { UAH: 1 },
  contracts: {},
  otherIncome: { UAH: 1 },
  expenses: {},
  creditPurchases: {},
  profit: { UAH: 1 },
  expensesByCategory: []
})

const debt = (id: string, direction: string, status: string): object => ({
  id,
  updatedAt: T,
  title: `Борг ${id}`,
  direction,
  kind: 'card',
  currency: 'UAH',
  balance: 1,
  startBalance: 1,
  status,
  closedAt: null,
  dueAt: null,
  payDay: null,
  rate: null,
  ratePeriod: 'month',
  minPayment: null,
  required: null,
  paidThisMonth: 0,
  nextDueAt: null,
  overdue: null,
  charged: 0,
  note: ''
})

const client = (id: string, platformId: string | null): object => ({
  id,
  updatedAt: T,
  tags: [],
  name: `Клієнт ${id}`,
  company: '',
  email: '',
  phone: '',
  messenger: '',
  website: '',
  country: '',
  status: 'active',
  currency: 'USD',
  notes: '',
  howToCommunicate: '',
  projectCount: 0,
  activeProjectCount: 0,
  paid: {},
  outstanding: {},
  overdue: {},
  platformId
})

const regular = (id: string, period: string, active: boolean): object => ({
  id,
  title: `Платіж ${id}`,
  amount: 100,
  currency: 'UAH',
  period,
  billingDay: 5,
  billingMonth: 12,
  category: 'subscription',
  active,
  essential: false,
  ownExpense: true,
  note: ''
})

const DEC5 = new Date(2026, 11, 5).getTime()
const NOV5 = new Date(2026, 10, 5).getTime()

const SECTIONS = {
  ideas: [
    idea('i1', 'inbox', ['seo'], true),
    idea('i2', 'inbox', []),
    idea('i3', 'done', ['seo', 'shopify'])
  ],
  income: {
    months: [month('2026-12'), month('2026-11')],
    other: [
      { id: 'o1', title: 'Грудень', amount: 1, currency: 'UAH', kind: 'other', at: T, note: '' },
      { id: 'o2', title: 'Листопад', amount: 1, currency: 'UAH', kind: 'other', at: NOV, note: '' }
    ],
    contracts: []
  },
  debts: {
    summary: { count: 2, owe: {}, owed: {}, dueThisMonth: {}, next: null },
    items: [debt('d1', 'owe', 'open'), debt('d2', 'owed', 'open'), debt('d3', 'owe', 'closed')]
  },
  expenses: {
    months: [month('2026-12'), month('2026-11')],
    items: [],
    regular: [
      regular('s1', 'monthly', true),
      regular('s2', 'yearly', true),
      regular('s3', 'monthly', false)
    ],
    // As Vault's page counts them: in November s1 was paid (less than its sum), s3 too before it was switched off.
    regularMonths: [
      {
        month: '2026-12',
        rows: [
          { id: 's1', dueAt: DEC5, paid: false, paidAmount: null },
          { id: 's2', dueAt: DEC5, paid: false, paidAmount: null }
        ]
      },
      {
        month: '2026-11',
        rows: [
          { id: 's1', dueAt: NOV5, paid: true, paidAmount: 80 },
          { id: 's3', dueAt: NOV5, paid: true, paidAmount: 100 }
        ]
      }
    ]
  },
  clients: {
    clients: [client('k1', 'up'), client('k2', null)],
    projects: [],
    platforms: [{ id: 'up', name: 'Upwork', color: '#14a800' }]
  }
} as unknown as SnapshotSections

type Id = 'ideas' | 'income' | 'expenses' | 'debts' | 'clients'

function run(
  id: Id,
  state: FilterState,
  sections: SnapshotSections = SECTIONS
): ReturnType<typeof filterSection> {
  const full = sectionView(id, sections)
  if (!full) throw new Error(id)
  return filterSection(id, full, sections, state)
}

const titles = (id: Id, state: FilterState): string[] =>
  run(id, state)?.view.groups.flatMap((g) => g.entries.map((e) => e.title)) ?? []

const control = (id: Id, state: FilterState, key: string): Control | undefined =>
  run(id, state)?.controls.find((c) => c.id === key)

const set = (id: Id, state: FilterState, key: string, value: string | undefined): FilterState =>
  setFilter(id, SECTIONS, state, key, value)

describe('phone filters', () => {
  it('ideas: status chips counted under the search and the tag, «Обране», «Мітка»', () => {
    expect(control('ideas', NO_FILTERS, 'status')).toMatchObject({
      kind: 'chips',
      allLabel: 'Усі',
      options: expect.arrayContaining([
        expect.objectContaining({ value: 'inbox', count: 2 }),
        expect.objectContaining({ value: 'done', count: 1 })
      ])
    })
    expect(control('ideas', NO_FILTERS, 'favorite')).toMatchObject({ value: false })
    const tag = set('ideas', NO_FILTERS, 'tag', 'seo')
    expect(titles('ideas', tag)).toEqual(['Ідея i1', 'Ідея i3'])
    const inbox = control('ideas', tag, 'status')
    expect(inbox?.kind === 'chips' && inbox.options.find((o) => o.value === 'inbox')?.count).toBe(1)
    expect(titles('ideas', set('ideas', NO_FILTERS, 'favorite', '1'))).toEqual(['Ідея i1'])
    // The whole query, any case, in the title or the text.
    expect(titles('ideas', { ...NO_FILTERS, search: 'SHOPIFY' })).toEqual(['Ідея i3'])
    expect(run('ideas', { ...NO_FILTERS, search: 'немає' })?.view.count).toBe(0)
  })

  it('a reset drops the search and the filters but keeps what is shown (a tab, a month)', () => {
    const state = { search: 'x', values: { tab: 'run', tag: 'seo', month: '2026-11' } }
    expect(resetFilters(state)).toEqual({ search: '', values: { tab: 'run', month: '2026-11' } })
    expect(run('ideas', state)?.filtered).toBe(true)
    expect(run('ideas', { search: 'x', values: {} })?.filtered).toBe(false)
  })

  it('income: the newest month by default, its records and totals', () => {
    expect(control('income', NO_FILTERS, 'month')).toMatchObject({
      value: '2026-12',
      months: ['2026-12', '2026-11']
    })
    expect(titles('income', NO_FILTERS)).toContain('Грудень')
    expect(titles('income', NO_FILTERS)).not.toContain('Листопад')
    const nov = run('income', set('income', NO_FILTERS, 'month', '2026-11'))
    expect(nov?.view.groups.flatMap((g) => g.entries.map((e) => e.title))).toContain('Листопад')
    expect(nov?.view.summary?.[0].label).toBe('Дохід')
    expect(nov?.view.groups.find((g) => g.id === 'months')?.entries[0].key).toBe('m-2026-11')
    expect(nov?.controls.some((c) => c.kind === 'month')).toBe(true)
  })

  it('expenses: the regular payments of a month as Vault counts them, with what was paid', () => {
    const regularOf = (state: FilterState, sections = SECTIONS): [string, string, string[]][] =>
      (
        run('expenses', state, sections)?.view.groups.find((g) => g.id === 'regular')?.entries ?? []
      ).map((e) => [e.title, e.aside ?? '', (e.marks ?? []).map((m) => m.text)])
    const nov = set('expenses', NO_FILTERS, 'month', '2026-11')
    expect(regularOf(NO_FILTERS).map(([t]) => t)).toEqual(['Платіж s1', 'Платіж s2'])
    const paid = regularOf(nov)
    expect(paid.map(([t]) => t)).toEqual(['Платіж s1', 'Платіж s3'])
    expect(paid[0][1]).toContain('80')
    expect(paid[0][2]).toContain('Оплачено')
    // An older snapshot without the month rows: the active monthly ones and the yearly ones billed in the month.
    const old = {
      ...SECTIONS,
      expenses: { ...SECTIONS.expenses!, regularMonths: undefined }
    } as SnapshotSections
    expect(regularOf(nov, old).map(([t]) => t)).toEqual(['Платіж s1'])
  })

  it('debts: open ones by default in one list; «Закриті» once something is closed', () => {
    expect(titles('debts', NO_FILTERS)).toEqual(['Борг d1', 'Борг d2'])
    expect(run('debts', NO_FILTERS)?.view.groups.map((g) => g.title)).toEqual([''])
    expect(control('debts', NO_FILTERS, 'state')).toMatchObject({ value: 'open' })
    const closed = set('debts', NO_FILTERS, 'state', 'closed')
    expect(titles('debts', closed)).toEqual(['Борг d3'])
    // «Відкриті» tapped again stays the default.
    expect(set('debts', closed, 'state', undefined).values.state).toBeUndefined()
    expect(titles('debts', set('debts', NO_FILTERS, 'direction', 'owed'))).toEqual(['Борг d2'])
  })

  it('clients: one tab at a time, the platform filter from the snapshot', () => {
    expect(titles('clients', NO_FILTERS)).toEqual(['Клієнт k1', 'Клієнт k2'])
    expect(control('clients', NO_FILTERS, 'platform')).toMatchObject({ allLabel: 'Усі платформи' })
    expect(titles('clients', set('clients', NO_FILTERS, 'platform', 'up'))).toEqual(['Клієнт k1'])
    expect(titles('clients', set('clients', NO_FILTERS, 'platform', '__direct__'))).toEqual([
      'Клієнт k2'
    ])
    expect(titles('clients', set('clients', NO_FILTERS, 'tab', 'projects'))).toEqual([])
    expect(run('clients', { search: '', values: { tab: 'projects' } })?.search).toBe(
      'Знайти проєкт'
    )
  })
})
