import { eq, sql } from 'drizzle-orm'
import type { ReviewApi } from '@shared/api'
import { MAX } from '@shared/domain/limits'
import type { EntitySummary } from '@shared/domain/common'
import { linkedPlanLength, linkPlanTasks, planTasks } from '@shared/plan-tasks'
import {
  planCardsSchema,
  weekSeriesSchema,
  reviewNotesSchema,
  type PlanCardsInput,
  type WeekSnapshot,
  type WeeklyReview
} from '@shared/domain/review'
import { weeklyReviews } from '../db/schema'
import { addDays, dayKey, newId, now, startOfDay, startOfWeek, UserError } from '../core/util'
import { WeeklyReviewSeries } from './weekly-review-series'

/** Builds the weekly snapshot (with week-over-week comparison) and stores your notes per week. */
export class WeeklyReviewService extends WeeklyReviewSeries {
  /** Current week is always fresh; finished weeks are frozen the first time they are opened. */
  async get(weekStartKey?: string): Promise<WeeklyReview> {
    const start = weekStartKey ? new Date(`${weekStartKey}T00:00:00`).getTime() : startOfWeek(now())
    const key = dayKey(startOfWeek(start))
    const existing = this.db
      .select()
      .from(weeklyReviews)
      .where(eq(weeklyReviews.weekStart, key))
      .get()
    const finished = addDays(startOfWeek(start), 7) <= now()
    if (existing?.snapshot && finished)
      return this.toReview(existing, this.liveOnly(existing.snapshot as WeekSnapshot))
    const snapshot = await this.snapshot(start)
    const ts = now()
    if (existing) {
      if (finished)
        this.db
          .update(weeklyReviews)
          .set({ snapshot, updatedAt: ts })
          .where(eq(weeklyReviews.id, existing.id))
          .run()
      return this.toReview(existing, snapshot)
    }
    const row = this.db
      .insert(weeklyReviews)
      .values({
        id: newId(),
        weekStart: key,
        snapshot: finished ? snapshot : null,
        summary: '',
        plan: '',
        createdAt: ts,
        updatedAt: ts
      })
      .returning()
      .get()
    return this.toReview(row, snapshot)
  }

  /**
   * A frozen week keeps its numbers, but its lists drop records deleted since: such a row opened «не знайдено».
   * Rows with a route of their own (a regular payment) open a page, not a record. «Наступного тижня» drops the days
   * that have passed since.
   */
  private liveOnly(snapshot: WeekSnapshot): WeekSnapshot {
    const alive = <T extends EntitySummary & { route?: string }>(items: T[]): T[] =>
      items.filter((i) => i.route || this.mods.registry.liveIds(i.type, [i.id]).has(i.id))
    return {
      ...snapshot,
      pending: snapshot.pending
        .map((g) => ({ ...g, items: alive(g.items) }))
        .filter((g) => g.items.length),
      done: alive(snapshot.done),
      upcoming: snapshot.upcoming.filter((u) => u.at >= startOfDay(now()))
    }
  }

  saveNotes(weekStart: string, patch: { summary?: string; plan?: string }): void {
    const existing = this.db
      .select()
      .from(weeklyReviews)
      .where(eq(weeklyReviews.weekStart, weekStart))
      .get()
    const ts = now()
    if (existing)
      this.db
        .update(weeklyReviews)
        .set({ ...patch, updatedAt: ts })
        .where(eq(weeklyReviews.id, existing.id))
        .run()
    else
      this.db
        .insert(weeklyReviews)
        .values({
          id: newId(),
          weekStart,
          snapshot: null,
          summary: patch.summary ?? '',
          plan: patch.plan ?? '',
          createdAt: ts,
          updatedAt: ts
        })
        .run()
  }

  /** All or nothing: the cards and the marks in the plan are written in one transaction. */
  createCards(input: PlanCardsInput): { boardId: string; count: number } {
    const { weekStart, columnId, tasks } = planCardsSchema.parse(input)
    const plan =
      this.db.select().from(weeklyReviews).where(eq(weeklyReviews.weekStart, weekStart)).get()
        ?.plan ?? ''
    const open = new Map(planTasks(plan).map((t) => [t.line, t]))
    const chosen = [...new Set(tasks.map((t) => t.line))].map((line) => {
      const task = open.get(line)
      if (!task || tasks.some((t) => t.line === line && t.text !== task.text))
        throw new UserError('План змінився — закрийте вікно й відкрийте його ще раз')
      return task
    })
    if (
      linkedPlanLength(
        plan,
        chosen.map((t) => t.line)
      ) > MAX.note
    )
      throw new UserError('У плані не вистачає місця для посилань на картки — скоротіть його')
    return this.ctx.tx(() => {
      const boardId = this.mods.boards.boardIdOfColumn(columnId)
      const created = chosen.map((t) => ({
        line: t.line,
        cardId: this.mods.boards.createCard({ boardId, columnId, title: t.title }).id
      }))
      this.saveNotes(weekStart, { plan: linkPlanTasks(plan, created) })
      return { boardId, count: created.length }
    })
  }

  list(): { weekStart: string; hasNotes: boolean }[] {
    return this.db
      .select({
        weekStart: weeklyReviews.weekStart,
        summary: weeklyReviews.summary,
        plan: weeklyReviews.plan
      })
      .from(weeklyReviews)
      .orderBy(sql`${weeklyReviews.weekStart} DESC`)
      .all()
      .map((r) => ({ weekStart: r.weekStart, hasNotes: !!(r.summary || r.plan) }))
  }

  api(): ReviewApi {
    return {
      get: async (args) => this.get(args?.weekStart),
      saveNotes: async (input) => {
        const { weekStart, summary, plan } = reviewNotesSchema.parse(input)
        this.saveNotes(weekStart, { summary, plan })
      },
      createCards: async (input) => this.createCards(input),
      list: async () => this.list(),
      series: async (args) => this.series(weekSeriesSchema.parse(args ?? {}).weeks)
    }
  }
}
