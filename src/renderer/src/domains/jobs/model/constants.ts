import { DRAFT_TITLES } from '@shared/entity-types'
import { PALETTE } from '@shared/colors'

/** Upcoming stages and undated vacancies load this many; a cut list says so instead of looking complete. */
export const UPCOMING_LIMIT = 100

/** Draft titles: an untouched new question is discarded on close; the first one is what «Питання» creates. */
export const DRAFTS: readonly string[] = DRAFT_TITLES.question ?? []

/** The palette of tags and events: a board colour is always a named swatch. */
export const BOARD_COLORS: readonly string[] = PALETTE

/** Colour of the next new board: the palette in turn. */
export function nextBoardColor(count: number): string {
  return BOARD_COLORS[count % BOARD_COLORS.length]
}

/** A column of rows on «Співбесіди» longer than this is cut to the rows near the screen (components/common/data/window-spacer). */
export const INTERVIEW_WINDOW_FROM = 10

/** About one row of «Співбесіди» (a stage, a vacancy without a date) until it is measured. */
export const INTERVIEW_ROW_ESTIMATE = 72

/** A job-site card (its norm, today's count and the history strip): its skeletons are this tall. */
export const SITE_CARD = 224
