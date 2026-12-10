import { CLIENT_STATUS_BADGE, CLIENT_STATUS_LABEL } from '@/domains/crm/model/labels'
import { fmtMinutes } from '@/lib/format/format'
import { PROJECT_STATUS_BADGE } from '@/lib/ui/status-tone'
import { BILLING_LABEL, PROJECT_STATUS_LABEL } from '@shared/domain/crm'
import type { SectionData } from '@shared/domain/phone'
import type { SectionParts } from './finance'
import {
  day,
  entry,
  facts,
  labelOf,
  link,
  markdown,
  markOf,
  preview,
  sum,
  sums,
  tileSum,
  tileSums,
  webHref
} from './helpers'
import type { Entry, Figure } from './types'

type Clients = SectionData<'clients'>

const money = (m: Record<string, number>, empty: string): string => tileSums(m) || empty

const clientEntry = (c: Clients['clients'][number]): Entry =>
  entry({
    key: `c-${c.id}`,
    title: c.name,
    hint: [c.company, c.country].filter(Boolean).join(' · '),
    marks: [markOf(CLIENT_STATUS_LABEL, CLIENT_STATUS_BADGE, c.status)],
    tags: c.tags,
    figures: [
      { label: 'Оплачено', value: money(c.paid, '—') },
      { label: 'Чекаємо', value: money(c.outstanding, '—') }
    ],
    updatedAt: c.updatedAt,
    blocks: [
      {
        type: 'figures',
        items: [
          {
            label: 'Проєкти в роботі',
            value: String(c.activeProjectCount),
            hint: `з ${c.projectCount} усього`
          },
          { label: 'Оплачено', value: money(c.paid, 'ще немає оплат') },
          { label: 'Очікується', value: money(c.outstanding, 'нічого') },
          ...(sums(c.overdue)
            ? [{ label: 'Прострочено', value: tileSums(c.overdue), warn: true }]
            : [])
        ]
      },
      ...facts(
        [
          { label: 'Компанія', value: c.company },
          { label: 'Пошта', value: c.email, href: c.email ? `mailto:${c.email}` : undefined },
          { label: 'Телефон', value: c.phone, href: c.phone ? `tel:${c.phone}` : undefined },
          { label: 'Месенджер', value: c.messenger, href: webHref(c.messenger) },
          link('Сайт', c.website),
          { label: 'Країна', value: c.country }
        ],
        'Контакти'
      ),
      ...markdown(c.howToCommunicate, 'Як спілкуватися'),
      ...markdown(c.notes, 'Нотатки')
    ]
  })

const projectEntry = (p: Clients['projects'][number]): Entry => {
  const amount = (n: number): string => (n ? sum(n, p.currency) : '')
  const price =
    p.billing === 'hourly' ? amount(p.rate) && `${amount(p.rate)} / год` : amount(p.fixedPrice)
  return entry({
    key: `p-${p.id}`,
    title: p.title,
    hint: [p.clientName, p.platformName].filter(Boolean).join(' · ') || preview(p.description),
    aside: price || undefined,
    marks: [
      markOf(PROJECT_STATUS_LABEL, PROJECT_STATUS_BADGE, p.status),
      ...(p.overduePayments > 0
        ? [{ text: 'Прострочена оплата', tone: 'destructive' as const }]
        : [])
    ],
    tags: p.tags,
    updatedAt: p.updatedAt,
    blocks: [
      {
        type: 'figures',
        items: [
          { label: 'Оплачено', value: money(p.paid, 'ще немає оплат') },
          {
            label: 'Очікується',
            value: p.outstandingAmount ? tileSum(p.outstandingAmount, p.currency) : 'нічого'
          },
          ...(p.trackedMinutes
            ? [{ label: 'Відпрацьовано', value: fmtMinutes(p.trackedMinutes) }]
            : [])
        ]
      },
      ...facts([
        { label: 'Клієнт', value: p.clientName ?? '' },
        { label: 'Платформа', value: p.platformName ?? '' },
        { label: 'Оплата', value: labelOf(BILLING_LABEL, p.billing) },
        { label: p.billing === 'hourly' ? 'Ставка' : 'Сума', value: price },
        { label: 'Початок', value: day(p.startAt) },
        { label: 'Дедлайн', value: day(p.dueAt) },
        link('Репозиторій', p.repoUrl),
        link('Staging', p.stagingUrl),
        link('Сайт', p.prodUrl)
      ]),
      ...markdown(p.description, 'Опис')
    ]
  })
}

/** Paid and expected over all clients, per currency. */
function totals(data: Clients): Figure[] {
  const add = (
    pick: (c: Clients['clients'][number]) => Record<string, number>
  ): Record<string, number> => {
    const out: Record<string, number> = {}
    for (const c of data.clients)
      for (const [cur, n] of Object.entries(pick(c))) out[cur] = (out[cur] ?? 0) + n
    return out
  }
  const active = data.projects.filter((p) => p.status === 'active').length
  return [
    {
      label: 'Оплачено',
      value: money(
        add((c) => c.paid),
        '0'
      )
    },
    {
      label: 'Чекаємо оплати',
      value: money(
        add((c) => c.outstanding),
        '0'
      )
    },
    { label: 'Проєкти в роботі', value: String(active), hint: `з ${data.projects.length} усього` }
  ]
}

export const clientGroups = (data: Clients): SectionParts => ({
  summary: data.clients.length ? totals(data) : undefined,
  groups: [
    { id: 'clients', title: 'Клієнти', entries: data.clients.map(clientEntry) },
    { id: 'projects', title: 'Проєкти', entries: data.projects.map(projectEntry) }
  ]
})
