import { addDays, startOfWeek } from 'date-fns'
import { reviewNotesSchema } from '@shared/domain/review'
import { limitsOf } from '@/lib/form/limits'
import { dayKey, fmtWeekRange } from '@/lib/format/format'

export const NOTES_LIMITS = limitsOf(reviewNotesSchema)

export const currentWeekKey = (): string => dayKey(startOfWeek(new Date(), { weekStartsOn: 1 }))

export const parseKey = (key: string): Date => new Date(`${key}T00:00:00`)

/** «23–29 листопада» for the week starting on `key`. */
export const weekLabel = (key: string): string =>
  fmtWeekRange(parseKey(key), addDays(parseKey(key), 6))
