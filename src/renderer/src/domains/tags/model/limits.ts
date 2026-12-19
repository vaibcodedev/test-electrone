import { tagInputSchema } from '@shared/domain/system'
import { limitsOf } from '@/lib/form/limits'

/** Lengths of a tag's fields (the name), from its schema. */
export const TAG_LIMITS = limitsOf(tagInputSchema)
