import { fixInputSchema } from '@shared/domain/fixes'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(fixInputSchema)

export type ResolvedFilter = 'open' | 'resolved'

export const RESOLVED_FILTERS = ['open', 'resolved'] as const

export const RESOLVED_FILTER_LABEL: Record<ResolvedFilter, string> = {
  open: 'Не вирішено',
  resolved: 'Вирішено'
}
