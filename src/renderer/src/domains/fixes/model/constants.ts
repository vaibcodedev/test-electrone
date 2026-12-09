import { fixInputSchema } from '@shared/domain/fixes'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(fixInputSchema)

/** The tile of an error without its text and solution: said in words, not an empty hole. */
export const NO_DETAILS = 'Текст помилки й рішення ще не додано'
/** The row of an error without its text (it shows only the error's first line). */
export const NO_ERROR_TEXT = 'Тексту помилки ще немає'
/** «Плитки / Список» of the page in the UI store. */
export const VIEW_KEY = 'fixes'

export type ResolvedFilter = 'open' | 'resolved'

export const RESOLVED_FILTERS = ['open', 'resolved'] as const

export const RESOLVED_FILTER_LABEL: Record<ResolvedFilter, string> = {
  open: 'Не вирішено',
  resolved: 'Вирішено'
}
