import type { ReactElement } from 'react'
import type { ClientSummary } from '@shared/domain/crm'
import { RecordCard } from '@/components/common/record/record-card'
import { usePlatformLabel } from '../../../hooks/use-platform-label'
import { PlatformDot } from '../../platform/platform-dot'

/**
 * The line under a client's name on its card: the platform with its colour dot, then company · country. One line:
 * a long platform name and a long place both end with «…» (the longer one gives up more), the whole line is the
 * `title`. Nothing to say — no line.
 */
export function ClientOrigin({
  client
}: {
  client: Pick<ClientSummary, 'platformId' | 'company' | 'country'>
}): ReactElement | null {
  const platform = usePlatformLabel(client.platformId)
  const place = [client.company, client.country].filter(Boolean).join(' · ')
  if (!platform && !place) return null
  return (
    <RecordCard.Description>
      <span
        className="flex min-w-0 items-center gap-1.5"
        title={[platform?.label, place].filter(Boolean).join(' · ')}
      >
        {platform && (
          <>
            <PlatformDot color={platform.color} />
            <span className="min-w-0 truncate">{platform.label}</span>
          </>
        )}
        {platform && place && <span aria-hidden>·</span>}
        {place && <span className="min-w-0 truncate">{place}</span>}
      </span>
    </RecordCard.Description>
  )
}
