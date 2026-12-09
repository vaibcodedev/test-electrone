import { useApi } from '@/api/query'
import type { PlatformPresence } from '../model/types'

/** Whether a record's platform still exists: the list is loading, the platform is there, or it was deleted. */
export function usePlatformPresence(platformId: string | null | undefined): PlatformPresence {
  const { data: platforms, isLoading } = useApi('platforms', 'list')
  if (isLoading) return 'loading'
  return platforms?.some((p) => p.id === platformId) ? 'known' : 'gone'
}
