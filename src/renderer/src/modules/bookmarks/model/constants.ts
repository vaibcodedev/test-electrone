import { bookmarkInputSchema } from '@shared/domain/bookmarks'
import { isLikelyUrl, limitsOf } from '@/lib/limits'

export const LIMITS = limitsOf(bookmarkInputSchema)

export const isUrl = (v: string): boolean => !!v.trim() && isLikelyUrl(v)

/** «Усі типи» in the kind filter: Select has no empty value. */
export const ALL_KINDS = '__all'
