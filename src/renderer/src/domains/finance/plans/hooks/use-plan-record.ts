import type { PlanPatch } from '@shared/domain/plans'
import { useApiMutation } from '@/api/query'
import { toastTrashed } from '@/components/common/feedback/trash-toast'

/** The open plan's own changes: a patch from its fields, or the trash (with «Скасувати» in the toast). */
export function usePlanRecord(id: string): {
  save: (patch: PlanPatch) => void
  remove: () => void
} {
  const update = useApiMutation('plans', 'update')
  const remove = useApiMutation('plans', 'remove', {
    onSuccess: () => toastTrashed('План переміщено в кошик', { type: 'finplan', id })
  })
  return {
    save: (patch) => update.mutate({ id, patch }),
    remove: () => remove.mutate(id)
  }
}
