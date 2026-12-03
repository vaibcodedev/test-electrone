import type { UseMutationResult } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { TimeRecord } from '@shared/domain/time'
import { useApiMutation } from '@/api/query'

/** «■»: the server drops a timer stopped in under a minute and answers null — said so instead of «записано». */
export function useStopTimer(): UseMutationResult<TimeRecord | null, Error, unknown> {
  return useApiMutation('timer', 'stop', {
    onSuccess: (rec) =>
      rec ? toast.success('Час записано') : toast.info('Менше хвилини — запис не збережено')
  })
}
