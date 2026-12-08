import type { ReactElement } from 'react'
import type { ClientSummary } from '@shared/domain/crm'
import { fmtHours } from '@/lib/format/format'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { CLIENT_STATUS_BADGE, CLIENT_STATUS_LABEL } from '../../../model/labels'
import { clientFigures, clientProjectsLine } from '../../../model/client-figures'
import { AvoidBadge } from '../../platform/avoid-badge'
import { ClientOrigin } from '../client-origin'
import { clientMenu } from '../../../model/menu'

/**
 * Client tile on /clients: the avatar beside the name and where the client is from; status, projects and hours in
 * one line; money in two windows at the bottom (RecordCard.Figures), «Проєктів ще немає» in one window without them.
 */
export function ClientCard({ client }: { client: ClientSummary }): ReactElement {
  const status = CLIENT_STATUS_BADGE[client.status]
  const projects = clientProjectsLine(client)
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
      <ClientOrigin client={client} />
      {/* Body, not Meta: the line stays under the name, the spare height of a taller row goes above the windows. */}
      <RecordCard.Body className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
        {client.status === 'avoid' && <AvoidBadge link={false} />}
        {status && <Badge variant={status}>{CLIENT_STATUS_LABEL[client.status]}</Badge>}
        {projects && <span>{projects}</span>}
        {client.defaultBilling === 'hourly' && client.trackedMinutes > 0 && (
          <span>{fmtHours(client.trackedMinutes)}</span>
        )}
      </RecordCard.Body>
      <RecordCard.Figures items={clientFigures(client)} empty="Проєктів ще немає" />
    </RecordCard>
  )
}
