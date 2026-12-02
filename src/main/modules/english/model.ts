/** Word rows and the training selection. */

import { and, asc, gte, isNotNull, isNull, lt, ne, or, sql, type SQL } from 'drizzle-orm'
import {
  ENGLISH_NEW_PER_DAY,
  ENGLISH_REVIEWS_PER_DAY,
  type EnglishToday,
  type WordStage
} from '@shared/domain/english'
import { hasGaps } from '@shared/english-gaps'
import { words } from '../../db/schema'
import { MASTERED_DAYS, REVIEW_DAYS } from '../../core/srs'
import { type DailyGoal } from '../english-session'

export type WordRow = typeof words.$inferSelect

/** Days of the statistics chart (a month; the week is its tail). */
export const CHART_DAYS = 30

export const DEFAULT_GOAL: DailyGoal = {
  newPerDay: ENGLISH_NEW_PER_DAY.default,
  reviewsPerDay: ENGLISH_REVIEWS_PER_DAY.default
}

/** SQL twin of `stageOf` (core/srs): the stage filter runs in the query, so pages stay correct. */
export function stageWhere(stage: WordStage): SQL {
  const reviewed = isNotNull(words.lastReviewedAt)
  switch (stage) {
    case 'new':
      return isNull(words.lastReviewedAt)
    case 'mastered':
      return and(reviewed, gte(words.intervalDays, MASTERED_DAYS))!
    case 'review':
      return and(
        reviewed,
        gte(words.intervalDays, REVIEW_DAYS),
        lt(words.intervalDays, MASTERED_DAYS)
      )!
    case 'learning':
      return and(reviewed, lt(words.intervalDays, REVIEW_DAYS))!
  }
}

/**
 * A rule without a single gap (shared/english-gaps) has no card to show: it stays out of the trainer, the «Ще N
 * нових» count and is marked in the dictionary — all by `isTrainable`. The SQL part only narrows the rows down.
 */
export const maybeTrainable = (): SQL =>
  or(ne(words.kind, 'rule'), sql`${words.example} LIKE '%[%]%'`)!

export const isTrainable = (w: { kind: string; example: string }): boolean =>
  w.kind !== 'rule' || hasGaps(w.example)

/** Same-millisecond inserts (an import) keep the file's order. */
export const ADDED_ORDER = [asc(words.createdAt), asc(sql`rowid`)]

export interface TodayState extends Omit<EnglishToday, 'newMore' | 'reviewsWaiting'> {
  /** Entries answered today: a forgotten one comes back without spending the cap again. */
  touched: Set<string>
  /** First answer of every entry ever studied. */
  firsts: number[]
}
