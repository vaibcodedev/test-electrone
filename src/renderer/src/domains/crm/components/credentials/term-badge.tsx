import { useState, type ReactElement } from 'react'
import { type Credential } from '@shared/domain/credentials'
import { fmtDayFull } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'

const DAY_MS = 86_400_000

/** «Діє до 3 грудня» / «Продовжити до …»: warn within 14 days, red once passed. */
export function TermBadge({ item }: { item: Credential }): ReactElement | null {
  const [now] = useState(() => Date.now())
  const at =
    item.kind === 'apiKey'
      ? item.fields.expiresAt
      : item.kind === 'hosting'
        ? item.fields.renewAt
        : null
  if (!at) return null
  const days = (at - now) / DAY_MS
  const text = `${item.kind === 'apiKey' ? 'Діє до' : 'Продовжити до'} ${fmtDayFull(at)}`
  return (
    <Badge variant={days < 0 ? 'destructive' : days <= 14 ? 'warn' : 'soft'}>
      {days < 0 && item.kind === 'apiKey' ? `Сплив ${fmtDayFull(at)}` : text}
    </Badge>
  )
}
