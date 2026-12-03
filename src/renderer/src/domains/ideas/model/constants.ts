import { ideaInputSchema } from '@shared/domain/ideas'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(ideaInputSchema)

/** The tile of an idea without a description: said in words, not an empty hole. */
export const NO_TEXT = 'Опису ще немає'
/** «Плитки / Список» of the page in the UI store. */
export const VIEW_KEY = 'ideas'

/** Badges in the active (ink) row take an ink tint, like TagList chips. */
export const ON_INK = 'in-data-active:bg-ink-foreground/12 in-data-active:text-ink-foreground'
