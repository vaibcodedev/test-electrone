/** Доходи й витрати: month totals and records as Vault counted them — the phone only shows the numbers. */
import { fmtDate } from '@/lib/format/format'
import { EXPENSE_CATEGORY_LABEL, INCOME_KIND_LABEL } from '@shared/domain/finance'
import type { SectionData } from '@shared/domain/phone'
import { monthOf } from '@shared/domain/plans/months'
import {
  day,
  entry,
  facts,
  fromPhone,
  labelOf,
  monthName,
  PHONE_MARK,
  prose,
  sum,
  sums,
  tileSum,
  tileSums
} from './helpers'
import {
  incomesIn,
  monthKey,
  PAYMENT_PREFIX,
  paymentsIn,
  regularIncomeEntry,
  regularIncomeMonthEntry,
  type RegularPayment
} from './regular'
import { balanceEntry, livingEntries, showsBalance, withdrawalEntry } from './money'
import type { Entry, Figure, Group, Mark } from './types'

/**
 * The records of each month («Регулярні доходи на <місяць>», «На життя») and «Гроші на платформах», kept for opening a
 * card of a month the list was switched to: never listed, counted or searched (sections.ts); a month's view shows its
 * own (filters/money.ts).
 */
export const MONTH_RECORDS = 'regular-months'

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

/** The phone's entries in a month's totals (pending-money.ts): income, expenses, both. */
const phoneNote = (m: Month, side?: 'income' | 'expenses'): string | undefined => {
  const p = m.pending
  if (!p) return undefined
  return fromPhone(side ? p[side] : p.income + p.expenses, p.changed)
}

/**
 * A month's total as one number in the base currency, as Vault counted it (each amount at the rate of its day); amounts
 * still without a rate follow it apart. null — an older snapshot, or the phone added entries on top (pending-money.ts
 * counts them by currency): then the sums by currency stand.
 */
function inBase(m: Month, side: 'income' | 'spent' | 'profit', tile = false): string | null {
  const b = m.inBase
  if (!b || m.pending) return null
  const unrated: Record<string, number> =
    side === 'profit' ? { ...b.unrated.income } : { ...b.unrated[side] }
  if (side === 'profit')
    for (const [c, v] of Object.entries(b.unrated.spent)) unrated[c] = (unrated[c] ?? 0) - v
  const main = (tile ? tileSum : sum)(b[side], b.base)
  const rest = sums(unrated)
  return rest ? `${main} · ${rest} без курсу` : main
}

/** The categories as one sum each in the base (like the totals); by currency while the phone has entries of its own. */
function categoryFacts(m: Month): { label: string; value: string }[] {
  const b = m.inBase
  if (b?.byCategory && !m.pending)
    return b.byCategory.map((c) => ({
      label: labelOf(EXPENSE_CATEGORY_LABEL, c.category),
      value: sum(c.total, b.base)
    }))
  return m.expensesByCategory.map((c) => ({
    label: labelOf(EXPENSE_CATEGORY_LABEL, c.category),
    value: sum(c.amount, c.currency)
  }))
}

const monthEntry = (m: Month, aside: string): Entry =>
  entry({
    key: `m-${m.month}`,
    title: monthName(m.month),
    hint: `Прибуток: ${inBase(m, 'profit') ?? none(sums(m.profit))}`,
    aside,
    marks: m.pending ? [PHONE_MARK] : undefined,
    blocks: [
      {
        type: 'hero',
        label: 'Прибуток',
        value: inBase(m, 'profit') ?? none(sums(m.profit)),
        caption: [
          `Дохід: ${inBase(m, 'income') ?? list(m.incomeTotal)}. Витрати: ${inBase(m, 'spent') ?? list(m.expenses)}.`,
          m.inBase && !m.pending
            ? `Усе в ${m.inBase.base} за курсом дня кожної операції.`
            : undefined,
          phoneNote(m)
        ]
          .filter(Boolean)
          .join(' ')
      },
      ...facts([
        { label: 'Оплати за проєктами', value: sums(m.contracts) },
        { label: 'Інші доходи', value: sums(m.otherIncome) },
        { label: 'Покупки в борг', value: sums(m.creditPurchases) }
      ]),
      ...facts(categoryFacts(m), 'Витрати за категоріями')
    ]
  })

/** The newest month first: the tiles over the list are its totals. */
const latest = (months: Month[]): Month | undefined =>
  [...months].sort((a, b) => (a.month < b.month ? 1 : -1))[0]

const monthTiles = (m: Month | undefined): Figure[] | undefined =>
  m && [
    {
      label: `Дохід · ${monthName(m.month)}`,
      value: inBase(m, 'income', true) ?? none(tileSums(m.incomeTotal)),
      hint: phoneNote(m, 'income')
    },
    {
      label: 'Витрати',
      value: inBase(m, 'spent', true) ?? none(tileSums(m.expenses)),
      hint: phoneNote(m, 'expenses')
    },
    {
      label: 'Прибуток',
      value: inBase(m, 'profit', true) ?? none(tileSums(m.profit)),
      hint: phoneNote(m)
    }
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
        ...prose(i.note, 'Нотатка')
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
  // A month's list carries the occurrences (filters/money.ts); the whole copy — the templates, and each month aside.
  const regular = data.regular ?? []
  const ofMonth = regular.flatMap((r) =>
    r.occurrences?.length ? [regularIncomeMonthEntry(r, r.occurrences[0].key.slice(0, 7))] : []
  )
  const templates = regular.filter((r) => !r.occurrences).map(regularIncomeEntry)
  const byMonth = (data.regularMonths ?? []).flatMap((m) =>
    incomesIn(data, m.month).map((r) => regularIncomeMonthEntry(r, m.month))
  )
  const balances = (data.platforms ?? []).filter(showsBalance).map(balanceEntry)
  return {
    summary: monthTiles(latest(data.months)),
    groups: [
      { id: 'regular', title: 'Регулярні доходи', entries: ofMonth },
      { id: 'regular-templates', title: 'Регулярні доходи', entries: templates },
      { id: MONTH_RECORDS, title: '', entries: [...byMonth, ...balances] },
      { id: 'contracts', title: 'Оплати за проєктами', entries: contracts },
      {
        id: 'withdrawals',
        title: 'Виплати з платформ',
        entries: (data.withdrawals ?? []).map(withdrawalEntry)
      },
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
        ...prose(e.note, 'Нотатка')
      ]
    })
  )
  // A month's list: the month's rows, then the others, to be found and changed (filters/month.ts).
  const regular = data.regular.filter((s) => !s.offMonth).map(paymentEntry)
  const others = data.regular.filter((s) => s.offMonth).map(paymentEntry)
  const byMonth = (data.regularMonths ?? []).flatMap((m) =>
    paymentsIn(data, m.month).map((s) => paymentEntry(s))
  )
  return {
    summary: monthTiles(latest(data.months)),
    groups: [
      { id: 'regular', title: 'Регулярні платежі', entries: regular },
      { id: 'regular-templates', title: 'Інші регулярні платежі', entries: others },
      { id: MONTH_RECORDS, title: '', entries: [...byMonth, ...livingEntries(data.living ?? [])] },
      { id: 'items', title: 'Витрати', entries: items },
      {
        id: 'months',
        title: 'По місяцях',
        entries: data.months.map((m) => monthEntry(m, sums(m.expenses)))
      }
    ]
  }
}

/** «14-го»; a yearly one with its month: «14 березня». */
const billingText = (s: RegularPayment): string =>
  s.period === 'yearly'
    ? fmtDate(
        new Date(2001, s.billingMonth, Math.min(s.billingDay, 28)).getTime(),
        'd MMMM'
      ).replace(/^\d+/, String(s.billingDay))
    : `${s.billingDay}-го`

/** A regular payment; of a month (`dueAt` set: the month's row) — with what was paid for it. */
function paymentEntry(s: RegularPayment): Entry {
  return entry({
    key: monthKey(PAYMENT_PREFIX, s.id, s.dueAt === undefined ? undefined : monthOf(s.dueAt)),
    title: s.title,
    hint: `${labelOf(PAYMENT_PERIOD, s.period)}, ${billingText(s)}`,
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
        aside: s.dueAt === undefined ? `Списання ${billingText(s)}` : `Списання ${day(s.dueAt)}`,
        caption: s.paid
          ? `Оплачено за місяць: ${sum(s.paidAmount ?? s.amount, s.currency)}`
          : undefined
      },
      ...prose(s.note, 'Нотатка')
    ]
  })
}
