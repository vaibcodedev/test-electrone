/**
 * «Фриланс» on the phone: proposals in the pipeline (active, then closed), red flags by how serious they are, the goals
 * of this week or month with their progress («станом на» the copy), the portfolio cases by name.
 */
import { GOAL_METRIC_LABEL, SEVERITY_LABEL } from '@/domains/freelance/model/labels'
import { formatGoalValue, goalStatus, periodRange } from '@/domains/freelance/model/goal-format'
import {
  BID_TYPE_LABEL,
  CLOSED_STATUSES,
  PROPOSAL_STATUS_BADGE,
  PROPOSAL_STATUS_LABEL
} from '@/domains/freelance/model/proposal-labels'
import { fmtDay, fmtMoney } from '@/lib/format/format'
import type { Currency } from '@shared/domain/crm'
import type { GoalMetric, GoalProgress, ProposalStatus } from '@shared/domain/freelance'
import type { SectionData } from '@shared/domain/phone'
import { entry, facts, labelOf, link, markdown, markOf, plain, preview, prose } from './helpers'
import type { Entry, Group, Tone } from './types'

type Proposals = SectionData<'proposals'>
type Proposal = Proposals['items'][number]

const SEVERITY_TONE: Record<number, Tone> = { 1: 'soft', 2: 'warn', 3: 'destructive' }

/** «500 USD фіксована», «25 USD/год». */
function bid(p: Proposal, currency: string): string {
  if (p.bidAmount <= 0) return ''
  const sum = fmtMoney(p.bidAmount, currency)
  return p.bidType === 'hourly' ? `${sum}/год` : `${sum} · ${labelOf(BID_TYPE_LABEL, p.bidType)}`
}

function proposalEntry(p: Proposal, platforms: Proposals['platforms']): Entry {
  const platform = platforms.find((x) => x.id === p.platformId)
  const currency = platform?.currency ?? 'USD'
  return entry({
    key: p.id,
    title: p.jobTitle,
    hint: [platform?.name, p.sentAt ? fmtDay(p.sentAt) : '', bid(p, currency)]
      .filter(Boolean)
      .join(' · '),
    marks: [
      {
        ...markOf(PROPOSAL_STATUS_LABEL, PROPOSAL_STATUS_BADGE, p.status),
        dot: platform?.color ?? undefined
      },
      ...(p.starred ? [{ text: 'Сильний', tone: 'success' as const }] : [])
    ],
    tags: p.tags,
    updatedAt: p.updatedAt,
    blocks: [
      ...facts([
        { label: 'Платформа', value: platform?.name ?? '' },
        { label: 'Надіслано', value: p.sentAt ? fmtDay(p.sentAt) : '' },
        { label: 'Ставка', value: bid(p, currency) },
        { label: 'Клієнт', value: p.clientName },
        { label: 'Країна клієнта', value: p.clientCountry },
        { label: 'Ніша', value: p.niche },
        link('Вакансія', p.jobUrl)
      ]),
      ...plain(p.coverLetter, 'Супровідний лист'),
      ...markdown(p.notes, 'Нотатки')
    ]
  })
}

/** Active proposals (draft → contract) first, then the closed ones, each in the page's order. */
export function proposalGroups(data: Proposals): Group[] {
  const closed = (p: Proposal): boolean => (CLOSED_STATUSES as string[]).includes(p.status)
  const of = (items: Proposal[]): Entry[] => items.map((p) => proposalEntry(p, data.platforms))
  return [
    { id: 'active', title: 'Активні', entries: of(data.items.filter((p) => !closed(p))) },
    { id: 'closed', title: 'Закриті', entries: of(data.items.filter(closed)) }
  ]
}

export const proposalStatusLabel = (status: string): string =>
  labelOf(PROPOSAL_STATUS_LABEL, status as ProposalStatus)

/** The most serious first. */
export const redflagGroups = (data: SectionData<'redflags'>): Group[] => [
  {
    id: 'all',
    title: '',
    entries: [...data]
      .sort((a, b) => b.severity - a.severity)
      .map((f) =>
        entry({
          key: f.id,
          title: f.title,
          hint: preview(f.signs),
          marks: [
            {
              text: SEVERITY_LABEL[f.severity] ?? String(f.severity),
              tone: SEVERITY_TONE[f.severity] ?? 'soft'
            }
          ],
          tags: f.tags,
          updatedAt: f.updatedAt,
          blocks: [...prose(f.signs, 'Як розпізнати'), ...prose(f.action, 'Що робити')]
        })
      )
  }
]

const goalTitle = (g: SectionData<'goals'>[number]): string =>
  g.title.trim() ||
  `${labelOf(GOAL_METRIC_LABEL, g.metric)} за ${g.period === 'week' ? 'тиждень' : 'місяць'}`

/** Each goal with its bar; the period and the state (Виконано / Відстає) as of the copy. */
export function goalGroups(data: SectionData<'goals'>, now = Date.now()): Group[] {
  return [
    {
      id: 'all',
      title: '',
      entries: data.map((g) => {
        const metric = g.metric as GoalMetric
        const value = (n: number): string => formatGoalValue(metric, n, g.currency as Currency)
        const state = goalStatus(g as unknown as GoalProgress, now)
        return entry({
          key: g.id,
          title: goalTitle(g),
          hint: `${value(g.current)} з ${value(g.target)}`,
          marks: [
            { text: state.label, tone: state.variant },
            ...(g.platformName ? [{ text: g.platformName, tone: 'outline' as const }] : [])
          ],
          tags: [],
          progress: {
            done: Math.min(g.current, g.target),
            total: g.target,
            continuous: true,
            label: `${Math.round(Math.min(1, g.ratio) * 100)}%`
          },
          blocks: [
            ...facts([
              { label: 'Показник', value: labelOf(GOAL_METRIC_LABEL, g.metric) },
              { label: 'Зараз', value: value(g.current) },
              { label: 'Мета', value: value(g.target) },
              { label: 'Період', value: periodRange(g.periodStart, g.periodEnd) },
              { label: 'Платформа', value: g.platformName ?? 'Усі' }
            ])
          ]
        })
      })
    }
  ]
}

export const portfolioGroups = (data: SectionData<'portfolio'>): Group[] => [
  {
    id: 'all',
    title: '',
    entries: data.map((c) =>
      entry({
        key: c.id,
        title: c.title,
        hint: [c.niche, c.stack].filter(Boolean).join(' · '),
        marks: c.niche ? [{ text: c.niche, tone: 'outline' }] : [],
        tags: c.tags,
        updatedAt: c.updatedAt,
        blocks: facts([
          { label: 'Ніша', value: c.niche },
          { label: 'Клієнт', value: c.client },
          { label: 'Стек', value: c.stack },
          link('Посилання', c.url)
        ])
      })
    )
  }
]
