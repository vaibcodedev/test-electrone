import { designInputSchema, moodboardInputSchema } from '@shared/domain/designs'
import { limitsOf } from '@/lib/form/limits'

export const DESIGN_LIMITS = limitsOf(designInputSchema)
export const MOODBOARD_LIMITS = limitsOf(moodboardInputSchema)
