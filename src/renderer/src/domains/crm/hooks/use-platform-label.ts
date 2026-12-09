import { usePlatforms } from './use-platforms'

/**
 * Name and colour of a platform (the stored name wins: a deleted platform keeps its label); null colour — the grey
 * dot of a platform without one. Drawn with PlatformDot.
 */
export function usePlatformLabel(
  platformId: string | null,
  name?: string | null
): { label: string; color: string | null } | null {
  const platforms = usePlatforms()
  if (!platformId) return null
  const p = platforms.find((x) => x.id === platformId)
  const label = name ?? p?.name
  if (!label) return null
  return { label, color: p?.color ?? null }
}
