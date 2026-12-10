/** Фінанси: month totals, records and debts as Vault counted them — the phone only shows the numbers. */
import { STATUS as PLAN_STATUS } from '@/domains/finance/plans/model/labels'
import { DEBT_KIND_LABEL } from '@shared/domain/debts'
import {
  EXPENSE_CATEGORY_LABEL,
  INCOME_KIND_LABEL,
  REGULAR_PERIOD_LABEL
} from '@shared/domain/finance'
import type { SectionData } from '@shared/domain/phone'
import { PLAN_KIND_LABEL } from '@shared/domain/plans'
import { day, entry, facts, labelOf, markdown, monthName, sum, sums } from './helpers'
import type { Entry, Group } from './types'

type Month = SectionData<'income'>['months'][number]

const monthEntry = (m: Month, aside: string): Entry =>
  entry({
    key: `m-${m.month}`,
    title: monthName(m.month),
    hint: `Прибуток: ${sums(m.profit) || '0'}`,
    aside,
    blocks: [
      ...facts([
        { label: 'Дохід', value: sums(m.incomeTotal) },
        { label: 'Оплати за проєктами', value: sums(m.contracts) },
        { label: 'Інші доходи', value: sums(m.otherIncome) },
        { label: 'Витрати', value: sums(m.expenses) },
        { label: 'Покупки в борг', value: sums(m.creditPurchases) },
        { label: 'Прибуток', value: sums(m.profit) }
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

export function incomeGroups(data: SectionData<'income'>): Group[] {
  const other = data.other.map((i) =>
    entry({
      key: `o-${i.id}`,
      title: i.title || labelOf(INCOME_KIND_LABEL, i.kind),
      hint: day(i.at),
      aside: sum(i.amount, i.currency),
      blocks: [
        ...facts([
          { label: 'Сума', value: sum(i.amount, i.currency) },
          { label: 'Дата', value: day(i.at) },
          { label: 'Тип', value: labelOf(INCOME_KIND_LABEL, i.kind) }
        ]),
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
      blocks: facts([
        { label: 'На руки', value: sum(c.net, c.currency) },
        { label: 'Сума', value: sum(c.gross, c.currency) },
        { label: 'Комісія', value: c.fee ? sum(c.fee, c.currency) : '' },
        { label: 'Оплачено', value: day(c.paidAt) },
        { label: 'Клієнт', value: c.clientName ?? '' },
        { label: 'Платформа', value: c.platformName ?? '' }
      ])
    })
  )
  return [
    {
      id: 'months',
      title: 'По місяцях',
      entries: data.months.map((m) => monthEntry(m, sums(m.incomeTotal)))
    },
    { id: 'contracts', title: 'Оплати за проєктами', entries: contracts },
    { id: 'other', title: 'Інші доходи', entries: other }
  ]
}

export function expenseGroups(data: SectionData<'expenses'>): Group[] {
  const items = data.items.map((e) =>
    entry({
      key: `e-${e.id}`,
      title: e.title || labelOf(EXPENSE_CATEGORY_LABEL, e.category),
      hint: [day(e.at), labelOf(EXPENSE_CATEGORY_LABEL, e.category)].join(' · '),
      aside: sum(e.amount, e.currency),
      blocks: [
        ...facts([
          { label: 'Сума', value: sum(e.amount, e.currency) },
          { label: 'Дата', value: day(e.at) },
          { label: 'Категорія', value: labelOf(EXPENSE_CATEGORY_LABEL, e.category) },
          { label: 'Регулярний платіж', value: e.regular ? 'так' : '' }
        ]),
        ...markdown(e.note, 'Нотатка')
      ]
    })
  )
  const regular = data.regular.map((s) =>
    entry({
      key: `r-${s.id}`,
      title: s.title,
      hint: s.active ? labelOf(REGULAR_PERIOD_LABEL, s.period) : 'Вимкнено',
      aside: sum(s.amount, s.currency),
      blocks: [
        ...facts([
          { label: 'Сума', value: sum(s.amount, s.currency) },
          { label: 'Періодичність', value: labelOf(REGULAR_PERIOD_LABEL, s.period) },
          { label: 'День списання', value: String(s.billingDay) },
          { label: 'Категорія', value: labelOf(EXPENSE_CATEGORY_LABEL, s.category) },
          { label: 'Обов’язковий', value: s.essential ? 'так' : '' },
          { label: 'Платить клієнт', value: s.ownExpense ? '' : 'так' },
          { label: 'Стан', value: s.active ? 'активний' : 'вимкнено' }
        ]),
        ...markdown(s.note, 'Нотатка')
      ]
    })
  )
  return [
    {
      id: 'months',
      title: 'По місяцях',
      entries: data.months.map((m) => monthEntry(m, sums(m.expenses)))
    },
    { id: 'regular', title: 'Регулярні платежі', entries: regular },
    { id: 'items', title: 'Витрати', entries: items }
  ]
}

type Debt = SectionData<'debts'>['items'][number]

const debtHint = (d: Debt): string => {
  if (d.overdue) return 'Прострочено'
  return d.nextDueAt ? `Наступний платіж: ${day(d.nextDueAt)}` : labelOf(DEBT_KIND_LABEL, d.kind)
}

const debtEntry = (d: Debt): Entry => {
  const money = (n: number | null): string => (n ? sum(n, d.currency) : '')
  return entry({
    key: d.id,
    title: d.title,
    hint: debtHint(d),
    aside: sum(d.balance, d.currency),
    blocks: [
      ...facts([
        { label: 'Залишок', value: sum(d.balance, d.currency) },
        { label: 'Було', value: sum(d.startBalance, d.currency) },
        { label: 'Напрямок', value: d.direction === 'owed' ? 'Мені винні' : 'Я винен' },
        { label: 'Тип', value: labelOf(DEBT_KIND_LABEL, d.kind) },
        { label: 'Термін', value: day(d.dueAt) },
        { label: 'День платежу', value: d.payDay === null ? '' : String(d.payDay) },
        { label: 'Обов’язковий платіж', value: money(d.required) },
        { label: 'Сплачено цього місяця', value: money(d.paidThisMonth) },
        { label: 'Наступний платіж', value: day(d.nextDueAt) },
        { label: 'Відсотки й комісії', value: money(d.charged) },
        { label: 'Закрито', value: day(d.closedAt) }
      ]),
      ...markdown(d.note, 'Нотатка')
    ]
  })
}

function debtSummary(s: SectionData<'debts'>['summary']): Entry {
  const next = s.next
  const nextText = next
    ? [next.title, day(next.at), next.amount === null ? '' : sum(next.amount, next.currency)]
        .filter(Boolean)
        .join(' · ')
    : ''
  return entry({
    key: 'summary',
    title: 'Підсумок',
    hint: [sums(s.owe) && `Я винен: ${sums(s.owe)}`, sums(s.owed) && `Мені: ${sums(s.owed)}`]
      .filter(Boolean)
      .join(' · '),
    blocks: facts([
      { label: 'Я винен', value: sums(s.owe) },
      { label: 'Мені винні', value: sums(s.owed) },
      { label: 'Цього місяця', value: sums(s.dueThisMonth) },
      { label: next?.overdue ? 'Прострочено' : 'Найближчий платіж', value: nextText }
    ])
  })
}

export function debtGroups(data: SectionData<'debts'>): Group[] {
  const of = (id: string, title: string, match: (d: Debt) => boolean): Group => ({
    id,
    title,
    entries: data.items.filter(match).map(debtEntry)
  })
  return [
    { id: 'summary', title: '', entries: [debtSummary(data.summary)] },
    of('owe', 'Я винен', (d) => d.status !== 'closed' && d.direction !== 'owed'),
    of('owed', 'Мені винні', (d) => d.status !== 'closed' && d.direction === 'owed'),
    of('closed', 'Закриті', (d) => d.status === 'closed')
  ]
}

type Plan = SectionData<'plans'>['items'][number]

function planEntry(p: Plan): Entry {
  const status =
    (PLAN_STATUS as Record<string, { label: string } | undefined>)[p.status]?.label ?? ''
  const money = (n: number): string => (n ? sum(n, p.currency) : '')
  const month = p.month
  return entry({
    key: p.id,
    title: p.title,
    hint: status,
    aside: money(p.target),
    blocks: [
      ...facts([
        { label: 'Стан', value: status },
        { label: 'Тип', value: labelOf(PLAN_KIND_LABEL, p.kind) },
        { label: 'Потрібно', value: money(p.target) },
        { label: 'Вже є', value: money(p.saved) },
        { label: 'Лишилось', value: money(p.need) },
        { label: 'На місяць', value: money(p.monthly) },
        { label: 'Не вистачає', value: money(p.shortfall) },
        { label: 'Термін', value: p.deadline && monthName(p.deadline) },
        { label: 'Досягнете', value: p.reachedAt ? monthName(p.reachedAt) : '' },
        { label: 'Заваджає', value: p.problem ?? '' }
      ]),
      ...(month
        ? facts(
            [
              { label: 'За планом', value: sum(month.plan, p.currency) },
              { label: 'Зроблено', value: sum(month.done, p.currency) },
              { label: 'Лишилось', value: sum(month.rest, p.currency) },
              { label: 'Відставання', value: money(month.behind) }
            ],
            monthName(month.month)
          )
        : []),
      ...markdown(p.note, 'Нотатка')
    ]
  })
}

export function planGroups(data: SectionData<'plans'>): Group[] {
  const plans: Group = { id: 'plans', title: '', entries: data.items.map(planEntry) }
  const d = data.deficit
  if (!d) return [plans]
  const month = monthName(d.month)
  const amount = sum(d.amount, data.base)
  const warning = entry({
    key: 'deficit',
    title: 'Не вистачає грошей',
    hint: month,
    aside: amount,
    blocks: facts([
      { label: 'Місяць', value: month },
      { label: 'Не вистачає', value: amount }
    ])
  })
  return [{ id: 'deficit', title: '', entries: [warning] }, plans]
}
