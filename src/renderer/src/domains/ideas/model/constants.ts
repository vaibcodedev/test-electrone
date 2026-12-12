import { ideaInputSchema } from '@shared/domain/ideas'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(ideaInputSchema)

export { VIEW_KEY } from './skeleton'

/** Badges in the active (ink) row take an ink tint, like TagList chips. */
export const ON_INK = 'in-data-active:bg-ink-foreground/12 in-data-active:text-ink-foreground'
