import { and, desc, eq, gte, inArray, isNotNull, sql, type SQL } from 'drizzle-orm'
import type { AnySQLiteTable } from 'drizzle-orm/sqlite-core'
import type { EntityType } from '@shared/entity-types'
import type { EntitySummary } from '@shared/domain/common'
import type { CollectionKey, DashboardData } from '@shared/domain/system'
import { isOverdue } from '@shared/due'
import type { DbContext } from '../db/client'
import {
  applicationStages,
  applications,
  cards,
  creditTxs,
  expenses,
  goals,
  ideas,
  incomes,
  livingLimits,
  payments,
  regularIncomes,
  resumes,
  subscriptions,
  tags,
  withdrawals
} from '../db/schema'
import type { AnyRow, EntityRegistry } from '../core/registry'
import { addDays, dayKey, endOfDay, now, startOfDay, startOfWeek } from '../core/util'
import type { PinService } from './pin-service'
import type { BoardsModule } from '../domains/boards'
import type { CalendarModule } from '../domains/calendar'
import type { EnglishModule } from '../domains/english'
import type { IdeasModule } from '../domains/ideas'
import type { KnowledgeModule } from '../domains/knowledge'
import type { ChecklistsModule } from '../domains/checklists'
import type { TimerService } from './timer/timer-service'
import type { TrashService } from './trash-service'

/** How many missed deadlines the home tile gets; the rest is only counted (`overdueTotal`). */
const OVERDUE_LIMIT = 20

/** Read model for the home screen. Aggregates across modules; never writes. */
export class DashboardService {
  constructor(
    private readonly ctx: DbContext,
    private readonly registry: EntityRegistry,
    private readonly pins: PinService,
    private readonly mods: {
      boards: BoardsModule
      calendar: CalendarModule
      timer: Pick<TimerService, 'running' | 'minutesInRange'>
      english: EnglishModule
      ideas: IdeasModule
      knowledge: KnowledgeModule
      checklists: ChecklistsModule
      trash: Pick<TrashService, 'count'>
    }
  ) {}

  /** Recently changed live records across modules; `types` narrows the scan to those descriptors. */
  recent(limit = 10, types?: readonly EntityType[]): EntitySummary[] {
    const all: EntitySummary[] = []
    const only = types ? new Set(types) : null
    for (const d of this.registry.all()) {
      if (only && !only.has(d.type)) continue
      const rows = this.ctx.orm
        .select()
        .from(d.table)
        .where(this.registry.live(d))
        .orderBy(desc(d.table.updatedAt))
        .limit(limit)
        .all() as AnyRow[]
      for (const r of rows)
        all.push({ type: d.type, id: r.id, ...d.summary(r), updatedAt: r.updatedAt })
    }
    return all.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)).slice(0, limit)
  }

  /** `count(*)` of a table, under `where` if given. */
  private size(table: AnySQLiteTable, where?: SQL): number {
    const q = this.ctx.orm.select({ c: sql<number>`count(*)` }).from(table)
    return (where ? q.where(where) : q).get()?.c ?? 0
  }

  /** Live records per entity type, and the collections that are not entities (a page shows «empty» from them). */
  private counts(): DashboardData['counts'] {
    const out: DashboardData['counts'] = {}
    for (const d of this.registry.all()) out[d.type] = this.size(d.table, this.registry.live(d))
    const liveApp = this.registry.live(this.registry.get('application'))
    // «Співбесіди»: the stages of live vacancies, and vacancies at an interview or a test without one.
    const stages =
      this.ctx.orm
        .select({ c: sql<number>`count(*)` })
        .from(applicationStages)
        .innerJoin(applications, eq(applications.id, applicationStages.applicationId))
        .where(liveApp)
        .get()?.c ?? 0
    const sizes: Record<CollectionKey, number> = {
      goal: this.size(goals),
      withdrawal: this.size(withdrawals),
      stage:
        stages +
        this.size(applications, and(liveApp, inArray(applications.status, ['interview', 'test']))),
      resume: this.size(resumes),
      tag: this.size(tags),
      trash: this.mods.trash.count(),
      money: [
        payments,
        incomes,
        regularIncomes,
        expenses,
        subscriptions,
        withdrawals,
        livingLimits,
        creditTxs
      ]
        .map((t) => this.size(t))
        .reduce((a, b) => a + b, 0)
    }
    return { ...out, ...sizes }
  }

  private activity(): { day: string; count: number }[] {
    const from = addDays(startOfDay(now()), -13)
    const done = this.ctx.orm
      .select({ at: cards.completedAt })
      .from(cards)
      .where(
        and(
          this.registry.live(this.registry.get('card')),
          isNotNull(cards.completedAt),
          gte(cards.completedAt, from)
        )
      )
      .all()
      .map((r) => r.at!)
    const checks = this.mods.checklists.doneSince(from).map((r) => r.doneAt)
    const buckets = new Map<string, number>()
    for (const at of [...done, ...checks]) {
      const day = dayKey(at)
      buckets.set(day, (buckets.get(day) ?? 0) + 1)
    }
    return Array.from({ length: 14 }, (_, i) => {
      const day = dayKey(addDays(from, i))
      return { day, count: buckets.get(day) ?? 0 }
    })
  }

  get(): DashboardData {
    const t = now()
    const todayStart = startOfDay(t)
    const todayEnd = endOfDay(t)
    const due = this.mods.boards.due({ from: 0, to: todayEnd })
    // Today's card whose hour has passed is already late: it moves from today's group to the late one.
    const late = due.filter((c) => isOverdue(c.dueAt, c.columnIsDone, t))
    const lateIds = new Set(late.map((c) => c.id))
    const dueToday = due.filter((c) => c.dueAt! >= todayStart && !lateIds.has(c.id))
    // The longest-missed first (due is sorted by date): the oldest debt is what must not drop out of sight.
    const overdue = late.slice(0, OVERDUE_LIMIT)
    const counts = this.counts()
    return {
      today: {
        cards: dueToday,
        overdue,
        overdueTotal: late.length,
        agenda: this.mods.calendar
          .feed(todayStart, addDays(todayEnd, 2))
          .filter((i) => i.source !== 'card')
      },
      pinned: this.pins.list('pin'),
      recent: this.recent(10),
      inboxIdeas: this.mods.ideas.repo.listWhere([eq(ideas.status, 'inbox')], undefined, 6),
      reading: this.mods.knowledge.bookmarkLinks.readingNow(5),
      english: {
        due: this.mods.english.dueCount(),
        total: counts.word ?? 0,
        wordOfDay: this.mods.english.wordOfDay()
      },
      // Any timer (a card's too) and all the week's time on live records, not only CRM projects.
      timer: this.mods.timer.running(),
      weekMinutes: this.mods.timer.minutesInRange(startOfWeek(t), t),
      counts,
      activity: this.activity()
    }
  }
}
