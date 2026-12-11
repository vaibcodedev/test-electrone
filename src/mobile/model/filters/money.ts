/** Filter rows of Клієнти й проєкти, Борги, Доходи and Витрати, as their pages in Vault have them. */
import { DIRECTION_LABEL } from '@/domains/finance/debts/model/labels'
import { NO_PLATFORM } from '@/domains/crm/model/labels'
import { monthName } from '@/lib/format/month'
import { PROJECT_STATUS_LABEL, PROJECT_STATUSES } from '@shared/domain/crm'
import type { SectionData } from '@shared/domain/phone'
import { monthOf } from '@shared/domain/plans/months'
import type { SectionView } from '../types'
import { contains, valueOf } from './helpers'
import type { Control, FilterState, SectionFilter } from './types'

/* ───────── Клієнти й проєкти ───────── */

type Clients = SectionData<'clients'>
const TAB = 'tab'
const PLATFORM = 'platform'
const STATUS = 'status'
/** «Без платформи» in the platform filter. */
const DIRECT = '__direct__'

const tabOf = (state: FilterState): 'clients' | 'projects' =>
  valueOf(state, TAB) === 'projects' ? 'projects' : 'clients'

const platformFits = (id: string | null | undefined, chosen: string | undefined): boolean =>
  !chosen || (chosen === DIRECT ? !id : id === chosen)

const clientsOf = (data: Clients, state: FilterState): Clients['clients'] =>
  data.clients.filter(
    (c) =>
      platformFits(c.platformId, valueOf(state, PLATFORM)) &&
      contains(state, [c.name, c.company, c.email, c.country])
  )

const projectsOf = (data: Clients, state: FilterState): Clients['projects'] => {
  const status = valueOf(state, STATUS)
  return data.projects.filter(
    (p) =>
      platformFits(p.platformId, valueOf(state, PLATFORM)) &&
      (!status || p.status === status) &&
      contains(state, [p.title, p.description])
  )
}

export const clientsFilter: SectionFilter<'clients'> = {
  search: (state) => (tabOf(state) === 'clients' ? 'Знайти клієнта' : 'Знайти проєкт'),
  controls: (data, state) => {
    const tab = tabOf(state)
    const status = valueOf(state, STATUS)
    const platforms = data.platforms ?? []
    return [
      {
        kind: 'segment',
        id: TAB,
        value: tab,
        options: [
          { value: 'clients', label: 'Клієнти', count: clientsOf(data, state).length },
          {
            value: 'projects',
            label: 'Проєкти',
            // The status filter is not on «Клієнти»: a count it narrowed would mislead.
            count: tab === 'clients' && status ? undefined : projectsOf(data, state).length
          }
        ]
      },
      // One button with a list, not a row of chips: platforms are the person's own records.
      ...(platforms.length && (data.clients.length || data.projects.length)
        ? [
            {
              kind: 'pick' as const,
              id: PLATFORM,
              allLabel: 'Усі платформи',
              resetLabel: 'Скинути платформу',
              find: 'Знайти платформу…',
              value: valueOf(state, PLATFORM),
              groups: [
                {
                  options: [
                    ...platforms.map((p) => ({
                      value: p.id,
                      label: p.name,
                      dot: p.color ?? 'var(--muted-foreground)'
                    })),
                    { value: DIRECT, label: NO_PLATFORM }
                  ]
                }
              ]
            }
          ]
        : []),
      ...(tab === 'projects' && (status || data.projects.length)
        ? [
            {
              kind: 'pick' as const,
              id: STATUS,
              allLabel: 'Усі статуси',
              resetLabel: 'Скинути статус',
              find: 'Знайти статус…',
              value: status,
              groups: [
                {
                  options: PROJECT_STATUSES.map((s) => ({
                    value: s,
                    label: PROJECT_STATUS_LABEL[s]
                  }))
                }
              ]
            }
          ]
        : [])
    ]
  },
  apply: (data, state) => ({
    ...data,
    clients: clientsOf(data, state),
    projects: projectsOf(data, state)
  }),
  // One tab is one list: the other one is not drawn, and no heading over it.
  shape: (view, state) => ({
    ...view,
    groups: view.groups.filter((g) => g.id === tabOf(state)).map((g) => ({ ...g, title: '' }))
  })
}

/* ───────── Борги ───────── */

const DIRECTION = 'direction'
const STATE = 'state'

export const debtsFilter: SectionFilter<'debts'> = {
  search: () => 'Шукати борг',
  controls: (data, state) => {
    const closed = data.items.filter((d) => d.status !== 'open').length
    const chosen = valueOf(state, STATE)
    const out: Control[] = [
      {
        kind: 'chips',
        id: DIRECTION,
        label: 'Хто кому',
        value: valueOf(state, DIRECTION),
        options: [
          { value: 'owe', label: DIRECTION_LABEL.owe },
          { value: 'owed', label: DIRECTION_LABEL.owed }
        ]
      }
    ]
    // Only once something is closed: «Відкриті» alone would be a chip with nothing to switch to.
    if (closed || chosen === 'closed')
      out.push({
        kind: 'chips',
        id: STATE,
        label: 'Стан',
        tone: 'neutral',
        value: chosen ?? 'open',
        options: [
          { value: 'open', label: 'Відкриті' },
          { value: 'closed', label: 'Закриті', count: closed }
        ]
      })
    return out
  },
  apply: (data, state) => {
    const direction = valueOf(state, DIRECTION)
    const closed = valueOf(state, STATE) === 'closed'
    return {
      ...data,
      items: data.items.filter(
        (d) =>
          (!direction || d.direction === direction) &&
          (d.status !== 'open') === closed &&
          contains(state, [d.title, d.note])
      )
    }
  },
  // «Відкриті» again is the default (the chip can't be unpicked into «all»).
  set: (_data, state, id, value) => ({
    ...state,
    values: { ...state.values, [id]: id === STATE && value !== 'closed' ? undefined : value }
  }),
  // One list in the page's order (the nearest payment first), not split by who owes whom.
  shape: (view, _state, data) => {
    const order = new Map(data.items.map((d, i) => [d.id, i]))
    const entries = view.groups
      .flatMap((g) => g.entries)
      .sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0))
    return { ...view, groups: entries.length ? [{ id: 'debts', title: '', entries }] : [] }
  }
}

/* ───────── Доходи й витрати: the month ───────── */

const MONTH = 'month'

/** The months the snapshot has totals for, newest first. */
const monthsOf = (data: { months: { month: string }[] }): string[] =>
  [...new Set(data.months.map((m) => m.month))].sort().reverse()

/** The chosen month while the snapshot has it; otherwise its newest. */
function monthIn(data: { months: { month: string }[] }, state: FilterState): string {
  const months = monthsOf(data)
  const chosen = valueOf(state, MONTH)
  return chosen && months.includes(chosen) ? chosen : (months[0] ?? '')
}

const monthControl = (data: { months: { month: string }[] }, state: FilterState): Control[] => {
  const months = monthsOf(data)
  return months.length ? [{ kind: 'month', id: MONTH, value: monthIn(data, state), months }] : []
}

/** The page's cards of the month, in its order; the first tile needs no month — the switch over it names it. */
const titled = (
  view: SectionView,
  titles: Record<string, string>,
  order: string[]
): SectionView => ({
  ...view,
  summary: view.summary?.map((f, i) => (i === 0 ? { ...f, label: 'Дохід' } : f)),
  groups: order.flatMap((id) =>
    view.groups.filter((g) => g.id === id).map((g) => ({ ...g, title: titles[id] ?? g.title }))
  )
})

export const incomeFilter: SectionFilter<'income'> = {
  controls: monthControl,
  apply: (data, state) => {
    const month = monthIn(data, state)
    return {
      months: data.months.filter((m) => m.month === month),
      other: data.other.filter((i) => monthOf(i.at) === month),
      contracts: data.contracts.filter((c) => monthOf(c.paidAt) === month)
    }
  },
  // The page's cards for the month: other income, then contract payments; the month's totals last.
  shape: (view, state, data) => {
    const month = monthName(monthIn(data, state))
    return titled(
      view,
      {
        other: `Інші доходи за ${month}`,
        contracts: 'Оплати за контрактами',
        months: 'Підсумки місяця'
      },
      ['other', 'contracts', 'months']
    )
  },
  ownSummary: true
}

type Expenses = SectionData<'expenses'>

/**
 * «Регулярні платежі на <місяць>» as Vault's page has them (with what was paid), in its order. A snapshot of an older
 * Vault has no month rows: due this month are then the active monthly ones and the yearly ones billed in it.
 */
function regularIn(data: Expenses, month: string): Expenses['regular'] {
  const rows = data.regularMonths?.find((m) => m.month === month)?.rows
  if (!rows) {
    const number = Number(month.slice(5))
    return data.regular.filter(
      (s) => s.active && (s.period !== 'yearly' || s.billingMonth === number)
    )
  }
  const byId = new Map(data.regular.map((s) => [s.id, s]))
  return rows.flatMap((r) => {
    const s = byId.get(r.id)
    return s ? [{ ...s, dueAt: r.dueAt, paid: r.paid, paidAmount: r.paidAmount }] : []
  })
}

export const expensesFilter: SectionFilter<'expenses'> = {
  controls: monthControl,
  apply: (data, state) => {
    const month = monthIn(data, state)
    return {
      months: data.months.filter((m) => m.month === month),
      items: data.items.filter((e) => monthOf(e.at) === month),
      regular: regularIn(data, month)
    }
  },
  shape: (view, state, data) => {
    const month = monthName(monthIn(data, state))
    return titled(
      view,
      {
        regular: `Регулярні платежі на ${month}`,
        items: `Витрати за ${month}`,
        months: 'Підсумки місяця'
      },
      ['regular', 'items', 'months']
    )
  },
  ownSummary: true
}
