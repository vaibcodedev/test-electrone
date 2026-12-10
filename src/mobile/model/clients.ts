import { CLIENT_STATUS_LABEL } from '@/domains/crm/model/labels'
import { fmtMinutes } from '@/lib/format/format'
import { BILLING_LABEL, PROJECT_STATUS_LABEL } from '@shared/domain/crm'
import type { SectionData } from '@shared/domain/phone'
import { day, entry, facts, labelOf, link, markdown, sum, sums, webHref } from './helpers'
import type { Entry, Group } from './types'

type Clients = SectionData<'clients'>

const clientEntry = (c: Clients['clients'][number]): Entry =>
  entry({
    key: `c-${c.id}`,
    title: c.name,
    hint: c.company || labelOf(CLIENT_STATUS_LABEL, c.status),
    aside: sums(c.outstanding),
    tags: c.tags,
    blocks: [
      ...facts([
        { label: 'Статус', value: labelOf(CLIENT_STATUS_LABEL, c.status) },
        { label: 'Компанія', value: c.company },
        { label: 'Пошта', value: c.email, href: c.email ? `mailto:${c.email}` : undefined },
        { label: 'Телефон', value: c.phone, href: c.phone ? `tel:${c.phone}` : undefined },
        { label: 'Месенджер', value: c.messenger, href: webHref(c.messenger) },
        link('Сайт', c.website),
        { label: 'Країна', value: c.country },
        { label: 'Проєктів', value: String(c.projectCount) },
        { label: 'Оплачено', value: sums(c.paid) },
        { label: 'Очікується', value: sums(c.outstanding) },
        { label: 'Прострочено', value: sums(c.overdue) }
      ]),
      ...markdown(c.howToCommunicate, 'Як спілкуватися'),
      ...markdown(c.notes, 'Нотатки')
    ]
  })

const projectEntry = (p: Clients['projects'][number]): Entry => {
  const money = (n: number): string => (n ? sum(n, p.currency) : '')
  return entry({
    key: `p-${p.id}`,
    title: p.title,
    hint: [p.clientName, labelOf(PROJECT_STATUS_LABEL, p.status)].filter(Boolean).join(' · '),
    tags: p.tags,
    blocks: [
      ...facts([
        { label: 'Статус', value: labelOf(PROJECT_STATUS_LABEL, p.status) },
        { label: 'Клієнт', value: p.clientName ?? '' },
        { label: 'Платформа', value: p.platformName ?? '' },
        { label: 'Оплата', value: labelOf(BILLING_LABEL, p.billing) },
        { label: 'Ставка за годину', value: money(p.rate) },
        { label: 'Сума', value: money(p.fixedPrice) },
        { label: 'Початок', value: day(p.startAt) },
        { label: 'Дедлайн', value: day(p.dueAt) },
        { label: 'Облік часу', value: p.trackedMinutes ? fmtMinutes(p.trackedMinutes) : '' },
        { label: 'Оплачено', value: sums(p.paid) },
        { label: 'Очікується', value: money(p.outstandingAmount) },
        link('Репозиторій', p.repoUrl),
        link('Staging', p.stagingUrl),
        link('Сайт', p.prodUrl)
      ]),
      ...markdown(p.description, 'Опис')
    ]
  })
}

export const clientGroups = (data: Clients): Group[] => [
  { id: 'clients', title: 'Клієнти', entries: data.clients.map(clientEntry) },
  { id: 'projects', title: 'Проєкти', entries: data.projects.map(projectEntry) }
]
