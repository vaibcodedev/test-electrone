import { useCallback } from 'react'
import type { TelegramStatus } from '@shared/domain/telegram'
import { queryClient, useApi } from '@/api/query'
import { useMainEvent } from '@/api/events'

/**
 * The bot's status, kept live: main pushes `telegram:status` when polling starts or fails, a chat is paired or a
 * record comes in, and the query is read again.
 */
export function useTelegramStatus(): TelegramStatus | undefined {
  const { data } = useApi('telegram', 'status')
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: ['telegram', 'status'] }),
    []
  )
  useMainEvent('telegram:status', refresh)
  return data
}
