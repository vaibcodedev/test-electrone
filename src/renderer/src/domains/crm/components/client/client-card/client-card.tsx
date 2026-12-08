import type { ReactElement } from 'react'
import type { ClientSummary, Currency } from '@shared/domain/crm'
import { fmtHours, fmtMoney, fmtMoneyCompact, plural } from '@/lib/format/format'
import { moneyEntries, splitMoney } from '@/lib/format/money'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { RecordCard, type RecordCardFigure } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { CLIENT_STATUS_BADGE, CLIENT_STATUS_LABEL } from '../../../model/labels'
import { AvoidBadge } from '../../platform/avoid-badge'
import { usePlatformLabel } from '../../../hooks/use-platform-label'
import { clientMenu } from '../../../model/menu'

type Money = Partial<Record<Currency, number>>

const exact = (m: Money): string =>
  moneyEntries(m)
    .map(([c, v]) => fmtMoney(v, c))
    .join(' + ')

/**
 * One window of money: the first currency short («100 млн USD»), the others as «+N» (never added up), the exact
 * sums in the tooltip. No money — the word instead of a zero.
 */
function moneyFigure(
  label: string,
  value: Money,
  none: string,
  extra?: Pick<RecordCardFigure, 'tone'> & { note?: string }
): RecordCardFigure {
  const { main, rest } = splitMoney(value)
  if (!main) return { label, value: none, tone: 'muted' }
  return {
    label,
    value: fmtMoneyCompact(main[1], main[0]),
    more: rest.length || undefined,
    title: [exact(value), extra?.note].filter(Boolean).join(' · '),
    tone: extra?.tone
  }
}

/**
 * «Оплачено» and «Чекаємо»; with overdue payments the second window says «Прострочено» (word and warn colour) and
 * its tooltip keeps the whole sum still expected. Waiting for money is the usual state: no colour for it.
 */
function moneyFigures(c: ClientSummary): RecordCardFigure[] {
  if (!c.projectCount) return []
  const overdue = c.overduePayments > 0 && moneyEntries(c.overdue).length > 0
  return [
    moneyFigure('Оплачено', c.paid, 'ще немає'),
    overdue
      ? moneyFigure('Прострочено', c.overdue, '', {
          tone: 'warn',
          note: `усього чекаємо ${exact(c.outstanding)}`
        })
      : moneyFigure('Чекаємо', c.outstanding, 'нічого')
  ]
}

/** «1 проєкт у роботі з 3», «2 проєкти»; nothing without projects — the window says it. */
function projectsLine(c: ClientSummary): string | null {
  if (!c.projectCount) return null
  const all = `${c.projectCount} ${plural(c.projectCount, ['проєкт', 'проєкти', 'проєктів'])}`
  if (!c.activeProjectCount) return all
  if (c.activeProjectCount === c.projectCount) return `${all} у роботі`
  return `${c.activeProjectCount} у роботі з ${c.projectCount}`
}

/** Under the name: the platform with its colour dot, then company · country — one line, «…» past the card. */
function Origin({ client }: { client: ClientSummary }): ReactElement | null {
  const platform = usePlatformLabel(client.platformId)
  const place = [client.company, client.country].filter(Boolean).join(' · ')
  if (!platform && !place) return null
  return (
    <RecordCard.Description className="line-clamp-1">
      {platform && (
        <span className="inline-flex items-center gap-1.5 align-middle">
          {platform.dot}
          {platform.label}
        </span>
      )}
      {platform && place && ' · '}
      {place}
    </RecordCard.Description>
  )
}

/**
 * Client tile on /clients: the avatar beside the name and where the client is from; status, projects and hours in
 * one line; money in two windows at the bottom (RecordCard.Figures), «Проєктів ще немає» in one window without them.
 */
export function ClientCard({ client }: { client: ClientSummary }): ReactElement {
  const status = CLIENT_STATUS_BADGE[client.status]
  const projects = projectsLine(client)
  return (
    <RecordCard
      layout="row"
      density="compact"
      menu={bindMenu(clientMenu, client)}
      archived={client.status === 'archived'}
    >
      <RecordCard.Media>
        <Avatar className="size-10">
          <AvatarFallback className="bg-card text-lead font-semibold">
            {client.name.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </RecordCard.Media>
      <RecordCard.Menu />
      <RecordCard.Title
        to={`/clients/${client.id}`}
        entity={{ type: 'client', id: client.id }}
        className="text-lead"
      >
        {client.name}
      </RecordCard.Title>
      <Origin client={client} />
      {/* Body, not Meta: the line stays under the name, the spare height of a taller row goes above the windows. */}
      <RecordCard.Body className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
        {client.status === 'avoid' && <AvoidBadge link={false} />}
        {status && <Badge variant={status}>{CLIENT_STATUS_LABEL[client.status]}</Badge>}
        {projects && <span>{projects}</span>}
        {client.defaultBilling === 'hourly' && client.trackedMinutes > 0 && (
          <span>{fmtHours(client.trackedMinutes)}</span>
        )}
      </RecordCard.Body>
      <RecordCard.Figures items={moneyFigures(client)} empty="Проєктів ще немає" />
    </RecordCard>
  )
}
