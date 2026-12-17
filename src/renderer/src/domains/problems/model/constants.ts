import { problemInputSchema } from '@shared/domain/problems'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(problemInputSchema)

/** The tile and the row of a problem without a solution: said in words, not an empty hole. */
export const NO_SOLUTION = 'Рішення ще не додано'
export { VIEW_KEY } from './skeleton'

export type ResolvedFilter = 'open' | 'resolved'

export const RESOLVED_FILTERS = ['open', 'resolved'] as const

export const RESOLVED_FILTER_LABEL: Record<ResolvedFilter, string> = {
  open: 'Шукаю рішення',
  resolved: 'Вирішено'
}
