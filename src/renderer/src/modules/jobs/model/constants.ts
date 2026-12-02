import { DRAFT_TITLES } from '@shared/entity-types'

/** Upcoming stages and undated vacancies load this many; a cut list says so instead of looking complete. */
export const UPCOMING_LIMIT = 100

/** Draft titles: an untouched new question is discarded on close; the first one is what «Питання» creates. */
export const DRAFTS: readonly string[] = DRAFT_TITLES.question ?? []
