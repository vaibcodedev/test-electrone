import { Fragment, type ReactElement } from 'react'
import type { ClientSummary, Currency } from '@shared/domain/crm'
import { fmtHours, fmtMoney, fmtMoneyCompact, plural } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { CLIENT_STATUS_BADGE, CLIENT_STATUS_LABEL } from '../../../model/labels'
import { AvoidBadge } from '../../platform/avoid-badge'
import { PlatformBadge } from '../../platform/platform-badge'
import { clientMenu } from '../../../model/menu'

/** «1 проєкт у роботі з 3», «2 проєкти», «Ще без проєктів». */
function projectsLine(c: ClientSummary): string {
  if (!c.projectCount) return 'Ще без проєктів'
  const all = `${c.projectCount} ${plural(c.projectCount, ['проєкт', 'проєкти', 'проєктів'])}`
  if (!c.activeProjectCount) return all
  if (c.activeProjectCount === c.projectCount) return `${all} у роботі`
  return `${c.activeProjectCount} у роботі з ${c.projectCount}`
}

/**
 * «оплачено 1,2 тис. USD + 300 EUR»: compact sums per currency (never converted), the exact ones in `title`
 * (docs/design-system.md → Числа в тексті). Nothing — no line.
 */
function money(label: string, value: Partial<Record<Currency, number>>): ReactElement | null {
  const entries = moneyEntries(value)
  if (!entries.length) return null
  // A narrow tile breaks the line only between currencies («+ 400,00 EUR» goes down whole), never inside a sum or
  // between the label and the first sum: «100 млн USD + 400,00 / EUR» read as cut.
  return (
    <span
      className="min-w-0 text-foreground tabular-nums"
      title={entries.map(([c, v]) => fmtMoney(v, c)).join(' + ')}
    >
      {entries.map(([c, v], i) => (
        <Fragment key={c}>
          {i > 0 && ' '}
          <span className="whitespace-nowrap">
            {i === 0 ? <span className="text-muted-foreground">{label} </span> : '+ '}
            {fmtMoneyCompact(v, c)}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/** Client tile on /clients: who (name, company · country), where from and status, then projects and money. */
export function ClientCard({ client }: { client: ClientSummary }): ReactElement {
  const status = CLIENT_STATUS_BADGE[client.status]
  return (
    <RecordCard
      menu={bindMenu(clientMenu, client)}
      archived={client.status === 'archived'}
      className="min-h-42"
    >
      <RecordCard.Media>
        <Avatar className="size-10">
          <AvatarFallback className="bg-card text-lead font-semibold">
            {client.name.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </RecordCard.Media>
      <RecordCard.Menu />
      <RecordCard.Title to={`/clients/${client.id}`} entity={{ type: 'client', id: client.id }}>
        {client.name}
      </RecordCard.Title>
      <RecordCard.Description className="line-clamp-1">
        {[client.company, client.country].filter(Boolean).join(' · ')}
      </RecordCard.Description>
      <RecordCard.Badges>
        {client.platformId && <PlatformBadge platformId={client.platformId} />}
        {client.status === 'avoid' && <AvoidBadge link={false} />}
        {status && <Badge variant={status}>{CLIENT_STATUS_LABEL[client.status]}</Badge>}
      </RecordCard.Badges>
      {/* Waiting for money is the usual state: warn is kept for real problems. */}
      <RecordCard.Meta className="flex-wrap gap-x-4 gap-y-1 text-caption">
        <span>{projectsLine(client)}</span>
        {money('оплачено', client.paid)}
        {money('чекаємо', client.outstanding)}
        {client.defaultBilling === 'hourly' && client.trackedMinutes > 0 && (
          <span>{fmtHours(client.trackedMinutes)}</span>
        )}
      </RecordCard.Meta>
    </RecordCard>
  )
}
