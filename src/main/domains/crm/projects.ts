import { desc, eq, isNull } from 'drizzle-orm'
import type { ProjectsApi } from '@shared/api'
import { pageSchema } from '@shared/domain/common'
import {
  PROJECT_STATUSES,
  projectInputSchema,
  projectListQuerySchema,
  projectPatchSchema,
  type CrmOverview,
  type Currency,
  type ProjectStatus,
  type ProjectSummary
} from '@shared/domain/crm'
import { clients, payments, projects } from '../../db/schema'
import type { Orm } from '../../db/client'
import { now, startOfMonth, startOfWeek, UserError } from '../../core/util'
import { idArg, splitTags, updateArgs, type ModuleContext } from '../context'
import type { Credentials } from './credentials'
import type { CrmSummaries } from './summaries'
import type { TimeTracker } from './time'
import {
  FINISHED_STATUSES,
  pauseChange,
  toPayment,
  type ClientRepo,
  type ProjectRepo,
  type ProjectRow
} from './shared'

/** Projects with their time, payments and logins; the CRM overview (this month, outstanding, overdue). */
export class Projects {
  constructor(
    private readonly m: ModuleContext,
    private readonly repo: ProjectRepo,
    private readonly clientRepo: ClientRepo,
    private readonly summaries: CrmSummaries,
    private readonly credentials: Credentials,
    private readonly time: TimeTracker
  ) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  /**
   * A retainer finished («Завершено», «Скасовано») without «Ретейнер до» gets the end date of finishing: billing stops
   * that month, and the date stays visible and editable. One finished before this rule — at its last change (that is
   * how it was billed until now). Reopening keeps the date: the person sees it and clears it to bill on.
   */
  private retainerEnd(
    row: ProjectRow,
    data: Partial<ProjectRow>
  ): Pick<ProjectRow, 'dueAt'> | Record<string, never> {
    const next = { ...row, ...data }
    if (
      next.billing !== 'retainer' ||
      next.dueAt !== null ||
      !FINISHED_STATUSES.includes(next.status)
    )
      return {}
    const finishing = !FINISHED_STATUSES.includes(row.status)
    return { dueAt: Math.max(finishing ? now() : row.updatedAt, next.startAt ?? row.createdAt) }
  }

  /**
   * A fixed price's stages are in the project's currency (Payments refuses another one): changing the currency under
   * stages left in the old one would make them uneditable and drop them from the progress. Refused, with what to do.
   */
  private assertStagesKeepCurrency(row: ProjectRow, data: Partial<ProjectRow>): void {
    const next = { ...row, ...data }
    if (next.currency === row.currency || next.billing !== 'fixed' || next.fixedPrice <= 0) return
    const stages = this.db
      .select({ status: payments.status, currency: payments.currency })
      .from(payments)
      .where(eq(payments.projectId, row.id))
      .all()
      .filter((x) => x.status !== 'cancelled' && x.currency === row.currency)
    if (stages.length)
      throw new UserError(
        `У проєкту є етапи в ${row.currency}: валюта фіксованої ціни й етапів однакова. Щоб змінити валюту, спершу видаліть або скасуйте ці етапи.`
      )
  }

  api(): ProjectsApi {
    const repo = this.repo
    const one = (id: string): ProjectSummary => this.summaries.projects([repo.getOrThrow(id)])[0]
    return {
      list: async (query) => {
        const q = projectListQuerySchema.extend(pageSchema.shape).parse(query ?? {})
        return this.summaries.projects(
          repo.listFavoritesFirst(
            [
              q.clientId ? eq(projects.clientId, q.clientId) : undefined,
              q.status ? eq(projects.status, q.status) : undefined,
              q.platformId === 'direct'
                ? isNull(projects.platformId)
                : q.platformId
                  ? eq(projects.platformId, q.platformId)
                  : undefined,
              repo.hasTag(q.tagId),
              repo.matches(q.search, [projects.title, projects.description])
            ],
            undefined,
            q.limit,
            q.offset
          )
        )
      },
      get: async (id) => {
        const p = repo.get(idArg.parse(id))
        return p ? this.summaries.projects([p])[0] : null
      },
      create: async (input) => {
        const [data, tagIds] = splitTags(projectInputSchema.parse(input))
        const id = this.m.db.tx(() => {
          if (data.clientId) {
            const client = this.clientRepo.rowOrThrow(data.clientId)
            // «Новий клієнт» asks no payment terms: a client without them (amount 0) takes the first project's,
            // so the next projects of this client start from them (ProjectDialog → withClientDefaults).
            const amount = data.billing === 'hourly' ? data.rate : data.fixedPrice
            if (client.defaultRate === 0 && amount > 0 && data.billing !== 'none')
              this.clientRepo.patch(client.id, {
                defaultBilling: data.billing,
                defaultRate: amount,
                currency: data.currency
              })
          }
          const start = data.startAt ?? now()
          const pause = {
            pausedAt: null,
            pausedDays: 0,
            ...pauseChange(null, { status: data.status, start, dueAt: data.dueAt })
          }
          return repo.insert({ ...data, ...pause, proposalId: null }, tagIds).id
        })
        return one(id)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(projectPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        const row = repo.rowOrThrow(id)
        this.assertStagesKeepCurrency(row, data)
        const end = this.retainerEnd(row, data)
        const next = { ...row, ...data, ...end }
        const pause = pauseChange(row, {
          status: next.status,
          start: next.startAt ?? row.createdAt,
          dueAt: next.dueAt
        })
        repo.patch(id, { ...data, ...end, ...pause }, tagIds)
        return one(id)
      },
      remove: async (id) => {
        const pid = idArg.parse(id)
        this.m.db.tx(() => {
          this.time.stopRunningOf(pid)
          repo.softDelete(pid)
        })
      },
      details: async (id) => {
        const p = repo.get(idArg.parse(id))
        if (!p) return null
        const project = this.summaries.projects([p])[0]
        return {
          project,
          client: p.clientId ? this.clientRepo.get(p.clientId) : null,
          payments: this.db
            .select()
            .from(payments)
            .where(eq(payments.projectId, p.id))
            .orderBy(desc(payments.createdAt))
            .all()
            .map(toPayment),
          credentials: this.credentials.forOwner({ projectIds: [p.id] })
        }
      },
      overview: async (): Promise<CrmOverview> => {
        const ts = now()
        const monthStart = startOfMonth(ts)
        const nextMonth = new Date(monthStart)
        nextMonth.setMonth(nextMonth.getMonth() + 1)
        const allPays = this.db
          .select({ pay: payments })
          .from(payments)
          .innerJoin(projects, eq(projects.id, payments.projectId))
          .where(isNull(projects.deletedAt))
          .all()
          .map((r) => toPayment(r.pay))
        const paidThisMonth: Partial<Record<Currency, number>> = {}
        for (const p of allPays) {
          // A payment dated ahead (typed into a later month) is not «this month» yet.
          if (
            p.status === 'paid' &&
            p.paidAt &&
            p.paidAt >= monthStart &&
            p.paidAt < nextMonth.getTime()
          ) {
            paidThisMonth[p.currency] = (paidThisMonth[p.currency] ?? 0) + p.amount
          }
        }
        // Same number as the project rows and client cards: max(earned − paid, open payments) per project.
        const outstanding: Partial<Record<Currency, number>> = {}
        for (const s of this.summaries.projects(repo.listWhere([]))) {
          if (s.outstandingAmount > 0) {
            outstanding[s.currency] = (outstanding[s.currency] ?? 0) + s.outstandingAmount
          }
        }
        const byStatus = repo.countBy(projects.status)
        const projectsByStatus = Object.fromEntries(
          PROJECT_STATUSES.map((st) => [st, byStatus[st] ?? 0])
        ) as Record<ProjectStatus, number>
        const byPlatform: CrmOverview['byPlatform'] = {}
        const platformKey = (id: string): string => (id === 'null' ? 'direct' : id)
        for (const [id, n] of Object.entries(this.clientRepo.countBy(clients.platformId))) {
          ;(byPlatform[platformKey(id)] ??= { clients: 0, projects: 0 }).clients = n
        }
        for (const [id, n] of Object.entries(repo.countBy(projects.platformId))) {
          ;(byPlatform[platformKey(id)] ??= { clients: 0, projects: 0 }).projects = n
        }
        return {
          monthMinutes: this.time.minutesInRange(monthStart, ts),
          weekMinutes: this.time.minutesInRange(startOfWeek(ts), ts),
          paidThisMonth,
          outstanding,
          activeProjects: projectsByStatus.active,
          totalProjects: Object.values(byStatus).reduce((a, b) => a + b, 0),
          overduePayments: allPays.filter((p) => p.overdue).length,
          projectsByStatus,
          byPlatform
        }
      }
    }
  }
}
