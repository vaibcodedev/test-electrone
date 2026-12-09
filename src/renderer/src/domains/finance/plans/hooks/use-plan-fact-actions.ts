import type { Currency } from '@shared/domain/crm'
import { useApiMutation } from '@/api/query'

/** The history of «Факт»: remove a contribution or a repayment, and count «Уже відкладено» in full again. */
export function usePlanFactActions(planId: string): {
  removeContribution: (id: string) => void
  removeRepayment: (id: string) => void
  /** States «Уже відкладено» anew: the debts' later payments no longer come out of it. */
  restateSaved: (saved: number, savedCurrency: Currency) => void
} {
  const removeContribution = useApiMutation('plans', 'removeContribution', {
    successMessage: 'Внесок видалено'
  })
  const removeEntry = useApiMutation('debts', 'removeEntry', { successMessage: 'Платіж видалено' })
  const restate = useApiMutation('plans', 'update', {
    successMessage: '«Уже відкладено» рахується повністю'
  })
  return {
    removeContribution: (id) => removeContribution.mutate(id),
    removeRepayment: (id) => removeEntry.mutate(id),
    restateSaved: (saved, savedCurrency) =>
      restate.mutate({ id: planId, patch: { saved, savedCurrency } })
  }
}
