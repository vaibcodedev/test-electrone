import { asc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { JobsApi } from '@shared/api'
import { pageSchema } from '@shared/domain/common'
import {
  APPLICATION_STATUSES,
  applicationInputSchema,
  applicationListQuerySchema,
  applicationPatchSchema,
  stageInputSchema,
  stagePatchSchema,
  type ApplicationStatus
} from '@shared/domain/jobs'
import { applications, applicationStages, interviewQuestions } from '../../db/schema'
import { newId, now, NotFoundError } from '../../core/util'
import { idArg, splitTags, updateArgs } from '../context'
import { CLOSED, toStage } from './shared'
import { ApplicationsStore } from './applications-store'

type ApplicationsApi = Pick<
  JobsApi,
  | 'list'
  | 'get'
  | 'create'
  | 'update'
  | 'remove'
  | 'followUps'
  | 'findByUrl'
  | 'addStage'
  | 'updateStage'
  | 'removeStage'
  | 'upcoming'
  | 'pastStages'
>

/** The applications pipeline: vacancies with status stamps and their interview stages. */
export class Applications extends ApplicationsStore {
  api(): ApplicationsApi {
    const apps = this.apps
    return {
      list: async (query) => {
        const q = applicationListQuerySchema.parse(query ?? {})
        const page = pageSchema.parse(query ?? {})
        return this.enrich(
          apps.listFavoritesFirst(
            [
              q.status ? eq(applications.status, q.status) : undefined,
              q.boardId ? eq(applications.boardId, q.boardId) : undefined,
              q.companyId ? eq(applications.companyId, q.companyId) : undefined,
              q.resumeId ? eq(applications.resumeId, q.resumeId) : undefined,
              apps.hasTag(q.tagId),
              apps.onlyFavorites(q.favorite),
              apps.matches(q.search, [
                applications.title,
                applications.companyName,
                applications.notes,
                applications.description
              ])
            ],
            [sql`coalesce(${applications.appliedAt}, ${applications.createdAt}) DESC`],
            page.limit,
            page.offset
          )
        )
      },
      get: async (id) => {
        const a = apps.get(idArg.parse(id))
        if (!a) return null
        return {
          ...this.enrich([a])[0],
          stages: this.db
            .select()
            .from(applicationStages)
            .where(eq(applicationStages.applicationId, a.id))
            .orderBy(
              asc(
                sql`coalesce(${applicationStages.at}, ${applicationStages.deadlineAt}, ${applicationStages.createdAt})`
              )
            )
            .all()
            .map(toStage),
          questions: this.questions.listWhere(
            [eq(interviewQuestions.applicationId, a.id)],
            [asc(interviewQuestions.createdAt)]
          )
        }
      },
      create: async (input) => {
        const [data, tagIds] = splitTags(applicationInputSchema.parse(input))
        const created = apps.insert(
          {
            ...data,
            appliedAt: data.appliedAt ?? (data.status === 'saved' ? null : now()),
            repliedAt: null,
            offerAt: null,
            closedAt: null,
            ...this.stamps(data.status)
          },
          tagIds
        )
        return this.one(created.id)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(applicationPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        const current = apps.rowOrThrow(id)
        apps.patch(id, { ...data, ...this.stamps(data.status, current) }, tagIds)
        if (
          data.title !== undefined ||
          data.companyId !== undefined ||
          data.companyName !== undefined
        ) {
          this.sync.syncAll(id)
        }
        return this.one(id)
      },
      // Stage events stay as they are: hidden while the vacancy is in the trash (STAGE_EVENTS_ALIVE).
      remove: async (id) => apps.softDelete(idArg.parse(id)),
      followUps: async () => this.followUps(),
      findByUrl: async (url) => {
        const found = this.findByLink(z.string().max(2048).parse(url))
        return found ? this.enrich([found])[0] : null
      },

      addStage: async (input) => {
        const data = stageInputSchema.parse(input)
        apps.rowOrThrow(data.applicationId)
        const ts = now()
        const row = this.db
          .insert(applicationStages)
          .values({
            ...data,
            id: newId(),
            eventId: null,
            deadlineEventId: null,
            createdAt: ts,
            updatedAt: ts
          })
          .returning()
          .get()
        this.sync.sync(row)
        const app = apps.rowOrThrow(data.applicationId)
        const nextStatus: ApplicationStatus = data.kind === 'test_task' ? 'test' : 'interview'
        // A planned stage moves the vacancy forward only: a test task added after an interview keeps «Співбесіда»,
        // and a past stage written down afterwards changes no status.
        const forward =
          data.status === 'planned' &&
          !CLOSED.includes(app.status as ApplicationStatus) &&
          APPLICATION_STATUSES.indexOf(nextStatus) >
            APPLICATION_STATUSES.indexOf(app.status as ApplicationStatus)
        if (forward) {
          apps.patch(app.id, { status: nextStatus, ...this.stamps(nextStatus, app) })
        } else apps.touch(app.id)
        return toStage(
          this.db.select().from(applicationStages).where(eq(applicationStages.id, row.id)).get()!
        )
      },
      updateStage: async (args) => {
        const { id, patch } = updateArgs(stagePatchSchema).parse(args)
        const stage = this.db
          .select()
          .from(applicationStages)
          .where(eq(applicationStages.id, id))
          .get()
        if (!stage) throw new NotFoundError('Етап', id)
        // A vacancy in the trash: its hidden events must not be re-created or re-armed.
        apps.rowOrThrow(stage.applicationId)
        const row = this.db
          .update(applicationStages)
          .set({ ...patch, updatedAt: now() })
          .where(eq(applicationStages.id, id))
          .returning()
          .get()!
        this.sync.sync(row)
        apps.touch(row.applicationId)
        return toStage(
          this.db.select().from(applicationStages).where(eq(applicationStages.id, id)).get()!
        )
      },
      removeStage: async (id) => {
        const row = this.db
          .select()
          .from(applicationStages)
          .where(eq(applicationStages.id, idArg.parse(id)))
          .get()
        if (!row) return
        this.m.db.tx(() => {
          this.sync.purgeStage(row)
          this.db.delete(applicationStages).where(eq(applicationStages.id, row.id)).run()
        })
      },
      upcoming: async (limit) =>
        this.upcomingStages(z.number().int().min(1).max(100).optional().parse(limit)),
      pastStages: async (limit) =>
        this.pastStages(z.number().int().min(1).max(500).optional().parse(limit))
    }
  }
}
