import { type ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { usePlatformLabel } from '../../../hooks/use-platform-label'
import { PlatformDot } from '../platform-dot'

export function PlatformBadge({
  platformId,
  name
}: {
  platformId: string | null
  name?: string | null
}): ReactElement | null {
  const p = usePlatformLabel(platformId, name)
  if (!p) return null
  return (
    <Badge variant="outline" className="gap-1.5">
      <PlatformDot color={p.color} />
      {p.label}
    </Badge>
  )
}
