import { and, eq, gte, isNotNull, isNull, lte, sql } from 'drizzle-orm'
import { CARD_ON_LIVE_BOARD } from '../domains/boards'
import {
  SERIES_KEYS,
  WEEK_SERIES_DEFAULT,
  type WeekSeries,
  type WeekSnapshot
} from '@shared/domain/review'
import {
  cards,
  checklistItems,
  checklists,
  ideas,
  notes,
  projects,
  timeRecords,
  weeklyReviews
} from '../db/schema'
import { addDays, dayKey, now } from '../core/util'
import { WeeklyReviewSnapshot } from './weekly-review-snapshot'
import { countByWeek, minutesByWeek, snapshotValue, weekStarts } from './weekly-review-series-math'

/**
 * Numbers per week for the mini-graphs: one query per metric over the whole range. A week frozen in «Підсумки»
 * keeps the numbers the person saw; the rest is computed from the records (the current week is always fresh).
 */
export abstract class WeeklyReviewSeries extends WeeklyReviewSnapshot {
  series(weeks: number = WEEK_SERIES_DEFAULT): WeekSeries {
    const at = now()
    const starts = weekStarts(at, weeks)
    const from = starts[0]
    const to = addDays(starts[starts.length - 1], 7) - 1
    const inRange = (col: Parameters<typeof gte>[0]): ReturnType<typeof and> =>
      and(gte(col, from), lte(col, to))
    const moments = (rows: { at: number | null }[]): (number | null)[] => rows.map((r) => r.at)
    const computed: Record<(typeof SERIES_KEYS)[number], number[]> = {
      cardsDone: countByWeek(
        moments(
          this.db
            .select({ at: cards.completedAt })
            .from(cards)
            .where(and(isNull(cards.deletedAt), CARD_ON_LIVE_BOARD, inRange(cards.completedAt)))
            .all()
        ),
        starts
      ),
      checksDone: countByWeek(
        moments(
          this.db
            .select({ at: checklistItems.doneAt })
            .from(checklistItems)
            .where(
              and(
                inRange(checklistItems.doneAt),
                sql`${checklistItems.checklistId} IN (SELECT ${checklists.id} FROM ${checklists} WHERE ${checklists.deletedAt} IS NULL)`
              )
            )
            .all()
        ),
        starts
      ),
      ideas: countByWeek(
        moments(
          this.db
            .select({ at: ideas.createdAt })
            .from(ideas)
            .where(and(isNull(ideas.deletedAt), inRange(ideas.createdAt)))
            .all()
        ),
        starts
      ),
      notes: countByWeek(
        moments(
          this.db
            .select({ at: notes.createdAt })
            .from(notes)
            .where(and(isNull(notes.deletedAt), inRange(notes.createdAt)))
            .all()
        ),
        starts
      ),
      minutes: minutesByWeek(
        this.db
          .select({
            startedAt: timeRecords.startedAt,
            endedAt: timeRecords.endedAt,
            minutes: timeRecords.minutes
          })
          .from(timeRecords)
          .innerJoin(
            projects,
            and(eq(timeRecords.entityType, 'project'), eq(projects.id, timeRecords.entityId))
          )
          .where(
            and(
              isNull(projects.deletedAt),
              isNotNull(timeRecords.endedAt),
              lte(timeRecords.startedAt, to),
              gte(timeRecords.endedAt, from)
            )
          )
          .all(),
        starts,
        at
      )
    }
    const keys = starts.map((s) => dayKey(s))
    const frozen = new Map(
      this.db
        .select({ weekStart: weeklyReviews.weekStart, snapshot: weeklyReviews.snapshot })
        .from(weeklyReviews)
        .all()
        .filter((r) => r.snapshot && keys.includes(r.weekStart))
        .map((r) => [r.weekStart, r.snapshot as WeekSnapshot])
    )
    const series: Record<string, number[]> = {}
    for (const key of SERIES_KEYS)
      series[key] = computed[key].map((v, i) => snapshotValue(frozen.get(keys[i]), key) ?? v)
    return { weeks: keys, series }
  }
}
