/** Доходи й витрати: month totals and records as Vault counted them — the phone only shows the numbers. */
import { EXPENSE_CATEGORY_LABEL, INCOME_KIND_LABEL } from '@shared/domain/finance'
import type { SectionData } from '@shared/domain/phone'
import { day, entry, facts, labelOf, markdown, monthName, sum, sums, tileSums } from './helpers'
import type { Entry, Figure, Group, Mark } from './types'

type Month = SectionData<'income'>['months'][number]

/** What a section adds over its list: totals in tiles, a warning. */
export interface SectionParts {
  groups: Group[]
  summary?: Figure[]
  notice?: string
}

/** How often a regular payment is charged (SUBSCRIPTION_PERIODS). */
const PAYMENT_PERIOD: Record<string, string> = { monthly: 'Щомісяця', yearly: 'Щороку' }

const none = (value: string): string => value || '0'

/** Sums of several currencies inside a sentence. */
const list = (m: Record<string, number>): string => none(sums(m)).replaceAll(' · ', ', ')

const monthEntry = (m: Month, aside: string): Entry =>
  entry({
    key: `m-${m.month}`,
    title: monthName(m.month),
    hint: `Прибуток: ${none(sums(m.profit))}`,
    aside,
    blocks: [
      {
        type: 'hero',
        label: 'Прибуток',
        value: none(sums(m.profit)),
        caption: `Дохід: ${list(m.incomeTotal)}. Витрати: ${list(m.expenses)}.`
      },
      ...facts([
        { label: 'Оплати за проєктами', value: sums(m.contracts) },
        { label: 'Інші доходи', value: sums(m.otherIncome) },
        { label: 'Покупки в борг', value: sums(m.creditPurchases) }
      ]),
      ...facts(
        m.expensesByCategory.map((c) => ({
          label: labelOf(EXPENSE_CATEGORY_LABEL, c.category),
          value: sum(c.amount, c.currency)
        })),
        'Витрати за категоріями'
      )
    ]
  })

/** The newest month first: the tiles over the list are its totals. */
const latest = (months: Month[]): Month | undefined =>
  [...months].sort((a, b) => (a.month < b.month ? 1 : -1))[0]

const monthTiles = (m: Month | undefined): Figure[] | undefined =>
  m && [
    { label: `Дохід · ${monthName(m.month)}`, value: none(tileSums(m.incomeTotal)) },
    { label: 'Витрати', value: none(tileSums(m.expenses)) },
    { label: 'Прибуток', value: none(tileSums(m.profit)) }
  ]

const platform = (name: string | null): Mark[] => (name ? [{ text: name, tone: 'outline' }] : [])

export function incomeGroups(data: SectionData<'income'>): SectionParts {
  const other = data.other.map((i) =>
    entry({
      key: `o-${i.id}`,
      title: i.title || labelOf(INCOME_KIND_LABEL, i.kind),
      hint: day(i.at),
      aside: sum(i.amount, i.currency),
      marks: [{ text: labelOf(INCOME_KIND_LABEL, i.kind), tone: 'outline' }],
      blocks: [
        { type: 'hero', label: 'Сума', value: sum(i.amount, i.currency), aside: day(i.at) },
        ...markdown(i.note, 'Нотатка')
      ]
    })
  )
  const contracts = data.contracts.map((c) =>
    entry({
      key: `c-${c.id}`,
      title: c.projectTitle,
      hint: [day(c.paidAt), c.clientName].filter(Boolean).join(' · '),
      aside: sum(c.net, c.currency),
      marks: platform(c.platformName),
      blocks: [
        {
          type: 'hero',
          label: 'На руки',
          value: sum(c.net, c.currency),
          aside: day(c.paidAt),
          caption: c.fee
            ? `Сума ${sum(c.gross, c.currency)} · комісія ${sum(c.fee, c.currency)}`
            : undefined
        },
        ...facts([
          { label: 'Клієнт', value: c.clientName ?? '' },
          { label: 'Платформа', value: c.platformName ?? '' }
        ])
      ]
    })
  )
  return {
    summary: monthTiles(latest(data.months)),
    groups: [
      { id: 'contracts', title: 'Оплати за проєктами', entries: contracts },
      { id: 'other', title: 'Інші доходи', entries: other },
      {
        id: 'months',
        title: 'По місяцях',
        entries: data.months.map((m) => monthEntry(m, sums(m.incomeTotal)))
      }
    ]
  }
}

export function expenseGroups(data: SectionData<'expenses'>): SectionParts {
  const items = data.items.map((e) =>
    entry({
      key: `e-${e.id}`,
      title: e.title || labelOf(EXPENSE_CATEGORY_LABEL, e.category),
      hint: day(e.at),
      aside: sum(e.amount, e.currency),
      marks: [
        { text: labelOf(EXPENSE_CATEGORY_LABEL, e.category), tone: 'outline' },
        ...(e.regular ? [{ text: 'Регулярний', tone: 'soft' as const }] : [])
      ],
      blocks: [
        { type: 'hero', label: 'Сума', value: sum(e.amount, e.currency), aside: day(e.at) },
        ...markdown(e.note, 'Нотатка')
      ]
    })
  )
  const regular = data.regular.map((s) =>
    entry({
      key: `r-${s.id}`,
      title: s.title,
      hint: `${labelOf(PAYMENT_PERIOD, s.period)}, ${s.billingDay}-го`,
      // Paid for the month: what was paid, as Vault's «Оплачено» counts it.
      aside: sum(s.paid ? (s.paidAmount ?? s.amount) : s.amount, s.currency),
      marks: [
        ...(s.paid ? [{ text: 'Оплачено', tone: 'success' as const }] : []),
        { text: labelOf(EXPENSE_CATEGORY_LABEL, s.category), tone: 'outline' },
        ...(s.essential ? [{ text: 'Обов’язковий', tone: 'soft' as const }] : []),
        ...(s.active ? [] : [{ text: 'Вимкнено', tone: 'soft' as const }]),
        ...(s.ownExpense ? [] : [{ text: 'Платить клієнт', tone: 'info' as const }])
      ],
      blocks: [
        {
          type: 'hero',
          label: labelOf(PAYMENT_PERIOD, s.period),
          value: sum(s.amount, s.currency),
          aside: s.dueAt === undefined ? `Списання ${s.billingDay}-го` : `Списання ${day(s.dueAt)}`,
          caption: s.paid
            ? `Оплачено за місяць: ${sum(s.paidAmount ?? s.amount, s.currency)}`
            : undefined
        },
        ...markdown(s.note, 'Нотатка')
      ]
    })
  )
  return {
    summary: monthTiles(latest(data.months)),
    groups: [
      { id: 'regular', title: 'Регулярні платежі', entries: regular },
      { id: 'items', title: 'Витрати', entries: items },
      {
        id: 'months',
        title: 'По місяцях',
        entries: data.months.map((m) => monthEntry(m, sums(m.expenses)))
      }
    ]
  }
}
