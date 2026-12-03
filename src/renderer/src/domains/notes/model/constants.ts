import { noteInputSchema } from '@shared/domain/notes'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(noteInputSchema)
export const NEW_TITLE = 'Нова нотатка'
/** The tile of a note without text: said in words, not an empty hole. */
export const NO_TEXT = 'Тексту ще немає'
/** «Плитки / Список» of the page in the UI store. */
export const VIEW_KEY = 'notes'

/** Filter key for notes without a folder (backend matches folder === ''). */
export const NO_FOLDER = '__none__'
