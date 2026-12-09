import type { Currency } from '@shared/domain/crm'
import type { PlanSettings } from '@shared/domain/plans'
import { useApiMutation } from '@/api/query'
import { useSetAssumptions } from './use-set-assumptions'

/** The suggestions of «Як пораховано» taken with one click: a living limit raised, other spending counted. */
export function useHowCountedActions(settings: Pick<PlanSettings, 'otherSpending'>): {
  updateLimit: (limitId: string, amount: number) => void
  countOther: (currency: Currency, amount: number) => void
} {
  const save = useSetAssumptions()
  const updateLimit = useApiMutation('finance', 'updateLivingLimit', {
    successMessage: 'Ліміт оновлено'
  })
  return {
    updateLimit: (id, amount) => updateLimit.mutate({ id, patch: { amount } }),
    countOther: (currency, amount) =>
      save.mutate({
        otherSpending: [
          ...settings.otherSpending.filter((o) => o.currency !== currency),
          { currency, amount }
        ]
      })
  }
}
