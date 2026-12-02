import { boardInputSchema, cardCheckInputSchema, cardInputSchema } from '@shared/domain/boards'
import { limitsOf, requiredOf } from '@/lib/form/limits'

export const BOARD_LIMITS = limitsOf(boardInputSchema)
export const BOARD_REQUIRED = requiredOf(boardInputSchema)

export const CARD_LIMITS = limitsOf(cardInputSchema)

/** Length of one checklist item. */
export const ENTRY_MAX = limitsOf(cardCheckInputSchema).text

/** Big kanban columns render in pages of this many cards; «Ще N» shows the next page. */
export const COLUMN_PAGE = 30

/** Why the board's info and archive wait: «Скасувати» of a title edit reverts the whole board row. */
export const TITLE_EDIT_HINT = 'Спершу збережіть або скасуйте зміни назви'
