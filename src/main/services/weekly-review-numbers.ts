import type { EntityRegistry } from '../core/registry'
import { and, eq, gte, isNull, lte, sql, type SQL } from 'drizzle-orm'
import { CARD_ON_LIVE_BOARD } from '../domains/boards'
import type { MoneyByCurrency } from '@shared/domain/finance'
import type { Currency } from '@shared/domain/crm'
import type { WeekSnapshot } from '@shared/domain/review'
import type { DbContext, Orm } from '../db/client'
import {
  applications,
  applicationStages,
  bookmarks,
  cards,
  checklistItems,
  checklists,
  ideas,
  interviewQuestions,
  notes,
  proposals,
  wordReviews,
  withdrawals
} from '../db/schema'

import type { FinanceModule } from '../domains/finance'
import type { CalendarModule } from '../domains/calendar'
import type { BoardsModule } from '../domains/boards'
import type { JobsModule } from '../domains/jobs'
import type { FreelanceModule } from '../domains/freelance'
import type { DevProjectsModule } from '../domains/dev-projects'
import type { GitClient } from './git-client'
import type { TimeReads } from './timer/time-reads'

const add = (m: MoneyByCurrency, c: Currency, v: number): void => {
  m[c] = Math.round(((m[c] ?? 0) + v) * 100) / 100
}

/** The week's numbers: counts across the modules and money. */
export abstract class WeeklyReviewNumbers {
  constructor(
    protected readonly ctx: DbContext,
    protected readonly mods: {
      registry: EntityRegistry
      finance: FinanceModule
      calendar: CalendarModule
      boards: BoardsModule
      jobs: JobsModule
      freelance: FreelanceModule
      dev: DevProjectsModule
      git: GitClient
      /** Time of every live owner of the timer: cards, CRM and local projects, runs of checklists. */
      time: Pick<TimeReads, 'minutesInRange' | 'minutesByOwner' | 'titlesOf' | 'liveRows'>
    }
  ) {}

  protected get db(): Orm {
    return this.ctx.orm
  }

  private count(
    table: Parameters<ReturnType<DbContext['orm']['select']>['from']>[0],
    where: ReturnType<typeof and>
  ): number {
    return (
      (
        this.db
          .select({ c: sql<number>`count(*)` })
          .from(table)
          .where(where)
          .get() as { c: number } | undefined
      )?.c ?? 0
    )
  }

  /** Raw numbers for a week (used for the current and the previous week). */
  protected async numbers(from: number, to: number): Promise<Record<string, number>> {
    const inRange = (col: Parameters<typeof gte>[0]): SQL | undefined =>
      and(gte(col, from), lte(col, to))
    // Time of every timer owner, only the part inside the week (a session over Sunday midnight is split, the
    // running one counts to now); owners in the trash are not counted.
    const minutes = this.mods.time.minutesInRange(from, to)
    const sentProposals = this.db
      .select()
      .from(proposals)
      .where(and(isNull(proposals.deletedAt), inRange(proposals.sentAt)))
      .all()
    const sentApps = this.db
      .select()
      .from(applications)
      .where(and(isNull(applications.deletedAt), inRange(applications.appliedAt)))
      .all()
    const commits = await this.mods.git.commitsBetween(this.mods.dev.paths(), from, to)
    return {
      cardsDone: this.count(
        cards,
        and(isNull(cards.deletedAt), CARD_ON_LIVE_BOARD, inRange(cards.completedAt))
      ),
      // Items of checklists in the trash don't count (same as the dashboard).
      checksDone: this.count(
        checklistItems,
        and(
          inRange(checklistItems.doneAt),
          sql`${checklistItems.checklistId} IN (SELECT ${checklists.id} FROM ${checklists} WHERE ${checklists.deletedAt} IS NULL)`
        )
      ),
      ideas: this.count(ideas, and(isNull(ideas.deletedAt), inRange(ideas.createdAt))),
      notes: this.count(notes, and(isNull(notes.deletedAt), inRange(notes.createdAt))),
      minutes,
      proposals: sentProposals.length,
      proposalReplies: this.count(
        proposals,
        and(isNull(proposals.deletedAt), inRange(proposals.repliedAt))
      ),
      contracts: this.count(
        proposals,
        and(isNull(proposals.deletedAt), inRange(proposals.hiredAt))
      ),
      credits: sentProposals.reduce((s, p) => s + p.credits + p.boostCredits, 0),
      applications: sentApps.length,
      appReplies: this.count(
        applications,
        and(isNull(applications.deletedAt), inRange(applications.repliedAt))
      ),
      // Stages of vacancies in the trash don't count.
      interviews: this.count(
        applicationStages,
        and(
          inRange(applicationStages.at),
          sql`${applicationStages.kind} != 'test_task'`,
          sql`${applicationStages.applicationId} IN (SELECT ${applications.id} FROM ${applications} WHERE ${applications.deletedAt} IS NULL)`
        )
      ),
      offers: this.count(
        applications,
        and(
          isNull(applications.deletedAt),
          eq(applications.status, 'offer'),
          inRange(applications.updatedAt)
        )
      ),
      words: this.count(wordReviews, inRange(wordReviews.reviewedAt)),
      questions: this.count(
        interviewQuestions,
        and(isNull(interviewQuestions.deletedAt), inRange(interviewQuestions.lastReviewedAt))
      ),
      bookmarksDone: this.count(
        bookmarks,
        and(isNull(bookmarks.deletedAt), eq(bookmarks.reading, true), inRange(bookmarks.finishedAt))
      ),
      commits
    }
  }

  protected money(from: number, to: number): WeekSnapshot['money'] {
    const net: MoneyByCurrency = {}
    for (const i of this.mods.finance.income(from, to)) add(net, i.currency, i.net)
    // Other income (salary, a gift…) is money in hand too; regular ones count once marked «Отримано».
    for (const i of this.mods.finance.otherIncome.incomesIn(from, to))
      add(net, i.currency, i.amount)
    const exp: MoneyByCurrency = {}
    // Finance's own list: a subscription the client pays is never counted as my expense.
    for (const e of this.mods.finance.expensesIn(from, to)) add(exp, e.currency, e.amount)
    for (const c of this.mods.freelance.creditPurchases(from, to)) add(exp, c.currency, c.cost)
    for (const w of this.db
      .select()
      .from(withdrawals)
      .where(and(gte(withdrawals.at, from), lte(withdrawals.at, to)))
      .all())
      add(exp, w.currency as Currency, w.fee)
    const profit: MoneyByCurrency = { ...net }
    for (const [c, v] of Object.entries(exp)) add(profit, c as Currency, -(v ?? 0))
    // One number each in the base currency, the same rule as the month's tiles (finance in-base.ts).
    const base = this.mods.finance.inBase(from, to)
    // Put aside for plans and the principal of debts repaid: money moved, neither of them an expense.
    return {
      net,
      expenses: exp,
      profit,
      inBase: { income: base.income, spent: base.spent, profit: base.profit },
      saved: this.mods.finance.plans.contributedIn(from, to),
      repaid: this.mods.finance.debts.repaidIn(from, to)
    }
  }
}
