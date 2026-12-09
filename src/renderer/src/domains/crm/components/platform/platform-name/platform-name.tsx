import { type ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { usePlatformLabel } from '../../../hooks/use-platform-label'
import { PlatformDot } from '../platform-dot'

/** Platform colour dot + name as text (rows, record view); nothing for an unknown platform. */
export function PlatformName({
  platformId,
  name,
  className
}: {
  platformId: string | null
  name?: string | null
  className?: string
}): ReactElement | null {
  const p = usePlatformLabel(platformId, name)
  if (!p) return null
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <PlatformDot color={p.color} />
      <span className="truncate">{p.label}</span>
    </span>
  )
}
