import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { hostOf, linkKey } from '@shared/url'
import type {
  Application,
  ApplicationStatus,
  StageKind,
  StageWithApplication
} from '@shared/domain/jobs'
import { applications, applicationStages, companies } from '../../db/schema'
import type { Orm } from '../../db/client'
import { DAY_MS, now } from '../../core/util'
import type { ModuleContext } from '../context'
import type { StageCalendarSync } from './stage-calendar-sync'
import {
  applicationTitle,
  CLOSED,
  OFFERED,
  REPLIED,
  toStage,
  type AppRepo,
  type AppRow,
  type QuestionRepo,
  type StageRow
} from './shared'

/** Applications with their stages: enrichment, follow-ups, upcoming and past stages. */
export abstract class ApplicationsStore {
  constructor(
    protected readonly m: ModuleContext,
    protected readonly apps: AppRepo,
    protected readonly questions: QuestionRepo,
    protected readonly sync: StageCalendarSync
  ) {}

  protected get db(): Orm {
    return this.m.db.orm
  }

  /** Adds the company name, the next planned stage and the stage count. */
  enrich(list: Omit<Application, 'company' | 'nextStage' | 'stageCount'>[]): Application[] {
    if (!list.length) return []
    const ids = list.map((a) => a.id)
    const stages = this.db
      .select()
      .from(applicationStages)
      .where(inArray(applicationStages.applicationId, ids))
      .orderBy(asc(applicationStages.at))
      .all()
    const companyIds = [...new Set(list.map((a) => a.companyId).filter((x): x is string => !!x))]
    const names = new Map(
      companyIds.length
        ? this.db
            .select({ id: companies.id, name: companies.name })
            .from(companies)
            .where(inArray(companies.id, companyIds))
            .all()
            .map((c) => [c.id, c.name])
        : []
    )
    const t = now()
    return list.map((a) => {
      const mine = stages.filter((s) => s.applicationId === a.id)
      const next =
        mine.find(
          (s) =>
            s.status === 'planned' && ((s.at ?? 0) >= t - 2 * 3600_000 || (s.deadlineAt ?? 0) >= t)
        ) ?? mine.find((s) => s.status === 'planned')
      return {
        ...a,
        company: (a.companyId && names.get(a.companyId)) || a.companyName,
        nextStage: next
          ? { id: next.id, kind: next.kind as StageKind, at: next.at ?? next.deadlineAt }
          : null,
        stageCount: mine.length
      }
    })
  }

  /**
   * Dates a status change implies: replied, offer, closed (or reopened), applied. An offer's date stays when the vacancy
   * is closed later (a refusal after an offer is still an offer in the funnel); going back to an open status before the
   * offer (a status set by mistake) clears it.
   */
  protected stamps(next: ApplicationStatus | undefined, current?: AppRow): Partial<AppRow> {
    if (!next) return {}
    const out: Partial<AppRow> = {}
    const ts = now()
    if (REPLIED.includes(next) && !current?.repliedAt) out.repliedAt = ts
    if (OFFERED.includes(next)) out.offerAt = current?.offerAt ?? ts
    else if (!CLOSED.includes(next) && current?.offerAt) out.offerAt = null
    if (CLOSED.includes(next)) out.closedAt = current?.closedAt ?? ts
    else if (current?.closedAt) out.closedAt = null
    if (next !== 'saved' && !current?.appliedAt) out.appliedAt = ts
    return out
  }

  protected one(id: string): Application {
    return this.enrich([this.apps.getOrThrow(id)])[0]
  }

  /** A live vacancy with the same page as `url` (`linkKey`: scheme, «www.», tracking parameters aside). */
  protected findByLink(url: string): ReturnType<AppRepo['listWhere']>[number] | null {
    const key = linkKey(url)
    const host = hostOf(url)
    if (!key || !host) return null
    return (
      this.apps
        .listWhere(
          [sql`instr(ulower(${applications.url}), ${host.toLocaleLowerCase('uk')}) > 0`],
          [desc(applications.createdAt)],
          200
        )
        .find((a) => linkKey(a.url) === key) ?? null
    )
  }

  /** Open applications whose follow-up date passed or with no answer for 7+ days. */
  followUps(): Application[] {
    return this.enrich(
      this.apps.listWhere(
        [
          sql`${applications.closedAt} IS NULL`,
          sql`(${applications.followUpAt} <= ${now()} OR (${applications.status} = 'applied' AND ${applications.appliedAt} <= ${now() - 7 * DAY_MS}))`
        ],
        [asc(applications.appliedAt)],
        30
      )
    )
  }

  private withApplication(
    rows: { stage: StageRow; title: string; companyName: string; companyId: string | null }[]
  ): StageWithApplication[] {
    return rows.map((r) => ({
      ...toStage(r.stage),
      applicationTitle: r.title,
      company: r.companyId
        ? applicationTitle(this.db, r.stage.applicationId).company
        : r.companyName
    }))
  }

  upcomingStages(limit = 10): StageWithApplication[] {
    const t = now() - 2 * 3600_000
    const rows = this.db
      .select({
        stage: applicationStages,
        title: applications.title,
        companyName: applications.companyName,
        companyId: applications.companyId
      })
      .from(applicationStages)
      .innerJoin(applications, eq(applications.id, applicationStages.applicationId))
      .where(
        and(
          isNull(applications.deletedAt),
          eq(applicationStages.status, 'planned'),
          sql`(${applicationStages.at} >= ${t} OR ${applicationStages.deadlineAt} >= ${t})`
        )
      )
      .orderBy(sql`coalesce(${applicationStages.at}, ${applicationStages.deadlineAt})`)
      .limit(limit)
      .all()
    return this.withApplication(rows)
  }

  /** Past or finished stages (newest first) — interview history with outcomes. */
  pastStages(limit = 50): StageWithApplication[] {
    const t = now() - 2 * 3600_000
    const rows = this.db
      .select({
        stage: applicationStages,
        title: applications.title,
        companyName: applications.companyName,
        companyId: applications.companyId
      })
      .from(applicationStages)
      .innerJoin(applications, eq(applications.id, applicationStages.applicationId))
      .where(
        and(
          isNull(applications.deletedAt),
          sql`(${applicationStages.status} != 'planned' OR coalesce(${applicationStages.deadlineAt}, ${applicationStages.at}, ${t + 1}) < ${t})`
        )
      )
      .orderBy(
        sql`coalesce(${applicationStages.at}, ${applicationStages.deadlineAt}, ${applicationStages.createdAt}) DESC`
      )
      .limit(limit)
      .all()
    return this.withApplication(rows)
  }
}
