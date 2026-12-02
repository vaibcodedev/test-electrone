import { type ReactElement } from 'react'
import { usePlatforms } from './use-platforms'

/** Name and colour dot of a platform (the stored name wins: a deleted platform keeps its label). */
export function usePlatformLabel(
  platformId: string | null,
  name?: string | null
): { label: string; dot: ReactElement } | null {
  const platforms = usePlatforms()
  if (!platformId) return null
  const p = platforms.find((x) => x.id === platformId)
  const label = name ?? p?.name
  if (!label) return null
  const dot = (
    <span
      className="size-1.5 shrink-0 rounded-full"
      style={{ background: p?.color ?? 'var(--muted-foreground)' }}
    />
  )
  return { label, dot }
}
