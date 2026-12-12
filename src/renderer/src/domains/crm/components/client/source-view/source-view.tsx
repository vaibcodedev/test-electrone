import { type ReactElement } from 'react'
import { type Client } from '@shared/domain/crm'
import { fmtMoney, fmtNumber, fmtPercent } from '@/lib/format/format'
import { InfoList, InfoRow } from '@/components/common/data/info-list'
import { Skeleton } from '@/components/ui/skeleton'
import { NO_PLATFORM } from '../../../model/labels'
import type { PlatformPresence } from '../../../model/types'
import { PlatformName } from '../../platform/platform-name'

export function SourceView({
  c,
  platform
}: {
  c: Client
  /** Whether the client's platform still exists (usePlatformPresence). */
  platform: PlatformPresence
}): ReactElement {
  if (!c.platformId) return <p className="text-body">{NO_PLATFORM}</p>
  // The group is already called «Платформа»: its name goes first on its own, not as a «Платформа» row.
  const details =
    !!c.country ||
    !!c.rating ||
    c.totalSpent !== null ||
    c.hireRate !== null ||
    c.paymentVerified !== null
  return (
    <>
      {/* A client keeps no platform name of its own: while the list loads, or once the platform is deleted,
          the group still says where the client came from. */}
      {platform === 'loading' ? (
        <Skeleton className="h-5 w-24" />
      ) : platform === 'known' ? (
        <PlatformName platformId={c.platformId} className="text-body font-medium" />
      ) : (
        <p className="text-body text-muted-foreground">Платформу видалено</p>
      )}
      {details && (
        <InfoList>
          {c.country && <InfoRow label="Країна">{c.country}</InfoRow>}
          {/* 0 is «no rating yet» (old records): the rating is 1–5. */}
          {!!c.rating && <InfoRow label="Рейтинг">{`★ ${fmtNumber(c.rating)}`}</InfoRow>}
          {c.totalSpent !== null && (
            <InfoRow label="Витрачено">{fmtMoney(c.totalSpent, c.currency)}</InfoRow>
          )}
          {c.hireRate !== null && <InfoRow label="Частка найму">{fmtPercent(c.hireRate)}</InfoRow>}
          {c.paymentVerified !== null && (
            <InfoRow label="Оплата">
              {c.paymentVerified ? 'верифікована' : 'не верифікована'}
            </InfoRow>
          )}
        </InfoList>
      )}
    </>
  )
}
