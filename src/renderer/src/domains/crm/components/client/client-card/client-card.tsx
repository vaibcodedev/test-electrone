import type { ReactElement } from 'react'
import type { ClientSummary } from '@shared/domain/crm'
import { fmtHours, fmtMoney, fmtMoneyCompact, plural } from '@/lib/format/format'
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

/** «оплачено 1,2 тис. USD»: compact sum, the exact one in `title` (docs/design-system.md → Числа в тексті). */
function money(label: string, amount: number, currency: string): ReactElement {
  return (
    <span>
      {label}{' '}
      <span className="text-foreground tabular-nums" title={fmtMoney(amount, currency)}>
        {fmtMoneyCompact(amount, currency)}
      </span>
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
        {client.paidTotal > 0 && money('оплачено', client.paidTotal, client.currency)}
        {client.outstandingTotal > 0 && money('чекаємо', client.outstandingTotal, client.currency)}
        {client.defaultBilling === 'hourly' && client.trackedMinutes > 0 && (
          <span>{fmtHours(client.trackedMinutes)}</span>
        )}
      </RecordCard.Meta>
    </RecordCard>
  )
}
