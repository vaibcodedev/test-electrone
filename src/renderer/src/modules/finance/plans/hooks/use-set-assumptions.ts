import { useApiMutation } from '@/api/query'

/** Settings are shared by every plan: changing one changes every answer, so it says so. */
export function useSetAssumptions(): ReturnType<typeof useApiMutation<'plans', 'setAssumptions'>> {
  return useApiMutation('plans', 'setAssumptions', { successMessage: 'Збережено для всіх планів' })
}
