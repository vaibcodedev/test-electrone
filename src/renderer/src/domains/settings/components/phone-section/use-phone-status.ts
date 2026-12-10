import { useCallback } from 'react'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { queryClient, useApi } from '@/api/query'
import { useMainEvent } from '@/api/events'

/**
 * The publishing status, kept live: main pushes `phone:status` when a publish starts, ends or fails, and the query
 * is read again.
 */
export function usePhoneStatus(): PhoneStatus | undefined {
  const { data } = useApi('phone', 'status')
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: ['phone', 'status'] }),
    []
  )
  useMainEvent('phone:status', refresh)
  return data
}
