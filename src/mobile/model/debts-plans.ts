/** Борги й фінплани: balances, payments and plan progress as Vault counted them. */
import { STATUS as PLAN_STATUS } from '@/domains/finance/plans/model/labels'
import { DEBT_KIND_LABEL } from '@shared/domain/debts'
import type { SectionData } from '@shared/domain/phone'
import { PLAN_KIND_LABEL } from '@shared/domain/plans'
import type { SectionParts } from './finance'
import {
  day,
  entry,
  facts,
  fromPhone,
  labelOf,
  markdown,
  monthName,
  monthOf,
  PHONE_MARK,
  sum,
  tileSum,
  tileSums
} from './helpers'
import type { Entry, Figure, Mark, Progress, Tone } from './types'

type Debt = SectionData<'debts'>['items'][number]

const REPAYMENTS: [string, string, string] = ['погашенням', 'погашеннями', 'погашеннями']
const SAVINGS: [string, string, string] = ['внеском', 'внесками', 'внесками']

const debtMarks = (d: Debt): Mark[] => [
  { text: d.direction === 'owed' ? 'Мені винні' : 'Я винен', tone: 'soft' },
  { text: labelOf(DEBT_KIND_LABEL, d.kind), tone: 'outline' },
  ...(d.status === 'closed' ? [{ text: 'Закрито', tone: 'success' as const }] : []),
  ...(d.overdue ? [{ text: 'Прострочено', tone: 'destructive' as const }] : []),
  ...(d.pending ? [PHONE_MARK] : [])
]

/** How much of the debt is gone (a sum: one bar). */
function paidOff(d: Debt): Progress | undefined {
  if (d.startBalance <= 0) return undefined
  const done = Math.min(d.startBalance, Math.max(0, d.startBalance - d.balance))
  const share = Math.round((done / d.startBalance) * 100)
  return { done, total: d.startBalance, continuous: true, label: `Повернуто ${share}%` }
}

function debtHint(d: Debt): string {
  if (d.overdue) return `Прострочено: ${d.overdue.what}, ${day(d.overdue.at)}`
  if (d.status === 'closed') return d.closedAt ? `Закрито ${day(d.closedAt)}` : 'Закрито'
  return d.nextDueAt ? `Наступний платіж ${day(d.nextDueAt)}` : labelOf(DEBT_KIND_LABEL, d.kind)
}

const debtEntry = (d: Debt): Entry => {
  const money = (n: number | null): string => (n ? sum(n, d.currency) : '')
  const payment =
    d.required && d.required > 0
      ? d.paidThisMonth >= d.required
        ? 'сплачено'
        : tileSum(d.required - d.paidThisMonth, d.currency)
      : 'немає'
  return entry({
    key: d.id,
    title: d.title,
    hint: debtHint(d),
    marks: debtMarks(d),
    progress: paidOff(d),
    figures:
      d.status === 'closed'
        ? undefined
        : [
            { label: 'Залишок', value: tileSum(d.balance, d.currency) },
            { label: 'Платіж', value: payment }
          ],
    updatedAt: d.updatedAt,
    blocks: [
      {
        type: 'hero',
        label: 'Залишок боргу',
        value: sum(d.balance, d.currency),
        aside: d.nextDueAt ? `Наступний платіж ${day(d.nextDueAt)}` : undefined,
        caption:
          [
            d.charged ? `Відсотки й комісії з початку обліку: ${money(d.charged)}` : '',
            d.pending ? fromPhone(d.pending.repaid, d.pending.changed, REPAYMENTS) : ''
          ]
            .filter(Boolean)
            .join('. ') || undefined,
        progress:
          d.required && d.required > 0
            ? {
                done: Math.min(d.paidThisMonth, d.required),
                total: d.required,
                continuous: true,
                label: `Цього місяця сплачено ${sum(d.paidThisMonth, d.currency)} з ${money(d.required)}`
              }
            : undefined,
        note: d.overdue ? `Прострочено: ${d.overdue.what}, ${day(d.overdue.at)}` : undefined
      },
      ...facts([
        { label: 'Було', value: sum(d.startBalance, d.currency) },
        { label: 'Термін', value: day(d.dueAt) },
        { label: 'День платежу', value: d.payDay === null ? '' : String(d.payDay) },
        { label: 'Мінімальний платіж', value: money(d.minPayment) },
        { label: 'Закрито', value: day(d.closedAt) }
      ]),
      ...markdown(d.note, 'Нотатка')
    ]
  })
}

function debtSummary(data: SectionData<'debts'>): Figure[] {
  const s = data.summary
  const next = s.next
  const p = s.pending
  const tiles: Figure[] = [
    { label: 'Я винен', value: tileSums(s.owe) || '0', hint: p && fromPhone(p.owe) },
    { label: 'Мені винні', value: tileSums(s.owed) || '0', hint: p && fromPhone(p.owed) },
    {
      label: 'Цього місяця',
      value: tileSums(s.dueThisMonth) || 'нічого',
      hint: p && fromPhone(p.due, p.changed, REPAYMENTS)
    }
  ]
  // Vault picks the next payment from the terms: a repayment made here may have paid it.
  const repaid = data.items.some(
    (d) => d.pending && d.title === next?.title && d.nextDueAt === next.at
  )
  if (next)
    tiles.push({
      label: next.overdue ? 'Прострочено' : 'Найближчий платіж',
      value: next.amount === null ? next.title : tileSum(next.amount, next.currency),
      hint: [next.title, day(next.at), repaid ? 'оновиться після Vault' : '']
        .filter(Boolean)
        .join(' · '),
      warn: next.overdue
    })
  return tiles
}

export function debtGroups(data: SectionData<'debts'>): SectionParts {
  const of = (
    id: string,
    title: string,
    match: (d: Debt) => boolean
  ): SectionParts['groups'][0] => ({
    id,
    title,
    entries: data.items.filter(match).map(debtEntry)
  })
  return {
    summary: debtSummary(data),
    groups: [
      of('owe', 'Я винен', (d) => d.status !== 'closed' && d.direction !== 'owed'),
      of('owed', 'Мені винні', (d) => d.status !== 'closed' && d.direction === 'owed'),
      of('closed', 'Закриті', (d) => d.status === 'closed')
    ]
  }
}

type Plan = SectionData<'plans'>['items'][number]

const planStatus = (status: string): { label: string; variant: Tone } | undefined =>
  (PLAN_STATUS as Record<string, { label: string; variant: Tone } | undefined>)[status]

function planEntry(p: Plan): Entry {
  const status = planStatus(p.status)
  const money = (n: number): string => (n ? sum(n, p.currency) : '')
  const month = p.month
  const saved: Progress | undefined =
    p.target > 0
      ? {
          done: Math.min(p.saved, p.target),
          total: p.target,
          continuous: true,
          label: `Відкладено ${sum(p.saved, p.currency)} з ${sum(p.target, p.currency)}`
        }
      : undefined
  const until = p.deadline ? `до ${monthOf(p.deadline)}` : ''
  return entry({
    key: p.id,
    title: p.title,
    hint: [labelOf(PLAN_KIND_LABEL, p.kind), until, p.monthly ? `${money(p.monthly)} / міс` : '']
      .filter(Boolean)
      .join(' · '),
    marks: [
      ...(status ? [{ text: status.label, tone: status.variant }] : []),
      ...(p.pending ? [PHONE_MARK] : [])
    ],
    progress: saved,
    updatedAt: p.updatedAt,
    blocks: [
      {
        type: 'hero',
        label: [status?.label, until].filter(Boolean).join(' '),
        value: p.monthly ? `${tileSum(p.monthly, p.currency)} на місяць` : money(p.target) || '—',
        caption:
          [
            p.reachedAt ? `Досягнете: ${monthName(p.reachedAt)}` : '',
            // The forecast (monthly sum, status) is Vault's: it counts the money put aside here once it has it.
            p.pending
              ? `${fromPhone(p.pending.saved, false, SAVINGS) ?? 'Зміни з телефона'} — розрахунок плану оновиться після Vault`
              : ''
          ]
            .filter(Boolean)
            .join('. ') || undefined,
        progress: saved,
        note: p.problem ?? undefined
      },
      ...(month
        ? [
            {
              type: 'figures' as const,
              label: monthName(month.month),
              items: [
                { label: 'За планом', value: tileSum(month.plan, p.currency) },
                { label: 'Зроблено', value: tileSum(month.done, p.currency) },
                { label: 'Лишилось', value: tileSum(month.rest, p.currency) },
                ...(month.behind
                  ? [{ label: 'Відставання', value: tileSum(month.behind, p.currency), warn: true }]
                  : [])
              ]
            }
          ]
        : []),
      ...facts([
        { label: 'Тип', value: labelOf(PLAN_KIND_LABEL, p.kind) },
        { label: 'Потрібно', value: money(p.target) },
        { label: 'Лишилось', value: money(p.need) },
        { label: 'Не вистачає', value: money(p.shortfall) },
        { label: 'Старт', value: p.start && monthName(p.start) },
        { label: 'Термін', value: p.deadline && monthName(p.deadline) }
      ]),
      ...markdown(p.note, 'Нотатка')
    ]
  })
}

export function planGroups(data: SectionData<'plans'>): SectionParts {
  const d = data.deficit
  return {
    notice: d
      ? `Не вистачає грошей: ${monthName(d.month)}, ${sum(d.amount, data.base)}`
      : undefined,
    groups: [{ id: 'plans', title: '', entries: data.items.map(planEntry) }]
  }
}
