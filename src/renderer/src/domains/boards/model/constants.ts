import {
  boardInputSchema,
  cardCheckInputSchema,
  cardInputSchema,
  cardTemplateInputSchema,
  columnInputSchema
} from '@shared/domain/boards'
import { limitsOf, rangesOf, requiredOf } from '@/lib/form/limits'

export const BOARD_LIMITS = limitsOf(boardInputSchema)
export const BOARD_REQUIRED = requiredOf(boardInputSchema)

export const CARD_LIMITS = limitsOf(cardInputSchema)

export const TEMPLATE_LIMITS = limitsOf(cardTemplateInputSchema)
export const TEMPLATE_REQUIRED = requiredOf(cardTemplateInputSchema)

/** The WIP limit field: whole numbers 1…999 (the column schema). */
export const WIP_RANGE = rangesOf(columnInputSchema).wipLimit ?? {}

/** Length of one checklist item. */
export const ENTRY_MAX = limitsOf(cardCheckInputSchema).text

/** Big kanban columns render in pages of this many cards; «Ще N» shows the next page. */
export const COLUMN_PAGE = 30

/** Why the board's info and archive wait: «Скасувати» of a title edit reverts the whole board row. */
export const TITLE_EDIT_HINT = 'Спершу збережіть або скасуйте зміни назви'
