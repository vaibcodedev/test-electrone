import { noteInputSchema } from '@shared/domain/notes'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(noteInputSchema)
export const NEW_TITLE = 'Нова нотатка'

/** Filter key for notes without a folder (backend matches folder === ''). */
export const NO_FOLDER = '__none__'
