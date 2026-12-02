import { PALETTE } from '@shared/colors'
import { tagInputSchema } from '@shared/domain/system'
import { limitsOf } from '@/lib/form/limits'

/** Same limit as tagInputSchema.name — a new tag can be created right from the picker. */
export const TAG_NAME_MAX = limitsOf(tagInputSchema).name

/** The shared PALETTE (@shared/colors), as a plain string[]: callers check `.includes(anyColour)`. */
export const TAG_COLORS: string[] = [...PALETTE]
