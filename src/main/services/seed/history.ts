/**
 * Test data only: the dates the public API stamps with «now» moved into the past, so «Підсумки тижня», the home
 * activity strip and the week charts of a fresh test database show several weeks, and words wait for a review.
 * Only these columns, only by id, only from the seed service (which runs in the test profile alone).
 */
import { eq, sql } from 'drizzle-orm'
import type { DbContext } from '../../db/client'
import {
  applications,
  cards,
  checklistItems,
  ideas,
  notes,
  wordReviews,
  words
} from '../../db/schema'
import type { BackdateTarget } from './types'

export function makeBackdate(
  db: DbContext
): (target: BackdateTarget, id: string, at: number) => void {
  return (target, id, at) => {
    const orm = db.orm
    switch (target) {
      case 'ideaCreated':
        orm.update(ideas).set({ createdAt: at, updatedAt: at }).where(eq(ideas.id, id)).run()
        return
      case 'noteCreated':
        orm.update(notes).set({ createdAt: at, updatedAt: at }).where(eq(notes.id, id)).run()
        return
      case 'cardCompleted':
        orm.update(cards).set({ completedAt: at }).where(eq(cards.id, id)).run()
        return
      case 'checkDone':
        orm.update(checklistItems).set({ doneAt: at }).where(eq(checklistItems.id, id)).run()
        return
      case 'wordReviewed':
        // The answers the seed gives «now» moved to that day, a minute apart: otherwise every word studied by the
        // seed counted as new today («Сьогодні: 95 з 10 нових»).
        {
          const rows = orm
            .select({ id: wordReviews.id })
            .from(wordReviews)
            .where(eq(wordReviews.wordId, id))
            .orderBy(wordReviews.reviewedAt, sql`rowid`)
            .all()
          rows.forEach((r, n) =>
            orm
              .update(wordReviews)
              .set({ reviewedAt: at + n * 60_000 })
              .where(eq(wordReviews.id, r.id))
              .run()
          )
          const last = at + Math.max(0, rows.length - 1) * 60_000
          orm.update(words).set({ lastReviewedAt: last }).where(eq(words.id, id)).run()
        }
        return
      case 'wordDue':
        // Reviewed days ago and due since `at`: «Повторити» has words waiting.
        orm
          .update(words)
          .set({ dueAt: at, lastReviewedAt: at - 3 * 86_400_000 })
          .where(eq(words.id, id))
          .run()
        return
      case 'applicationApplied':
        // Create stamps «applied / replied» with now: the weekly chart of «Статистика» needs past weeks.
        orm
          .update(applications)
          .set({
            appliedAt: at,
            createdAt: at,
            repliedAt: sql`case when ${applications.repliedAt} is null then null else ${at + 2 * 86_400_000} end`
          })
          .where(eq(applications.id, id))
          .run()
    }
  }
}
