import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import type { TimeApi } from '@shared/api'
import {
  timeEntryInputSchema,
  timeEntryPatchSchema,
  type RunningTimer,
  type TimeEntry
} from '@shared/domain/crm'
import type { TimeRecord } from '@shared/domain/time'
import { projects } from '../../db/schema'
import type { Orm } from '../../db/client'
import { NotFoundError, UserError } from '../../core/util'
import type { TimerService } from '../../services/timer/timer-service'
import { idArg, updateArgs, type ModuleContext } from '../context'
import type { ProjectRepo } from './shared'

/** What CRM needs from the app-wide timer. */
export type CrmTimer = Pick<
  TimerService,
  | 'running'
  | 'start'
  | 'stop'
  | 'stopFor'
  | 'list'
  | 'find'
  | 'recordsOf'
  | 'create'
  | 'update'
  | 'reassign'
  | 'remove'
  | 'minutesInRange'
>

const toEntry = (r: TimeRecord): TimeEntry => ({
  id: r.id,
  projectId: r.entityId,
  description: r.description,
  startedAt: r.startedAt,
  endedAt: r.endedAt,
  minutes: r.minutes,
  billable: r.billable,
  createdAt: r.createdAt
})

/**
 * The CRM face of the app-wide timer (TimerService): `time.*` keeps its shapes (projectId, RunningTimer) for older
 * callers and the tray; every record lives in `time_records` with the project as its owner.
 */
export class TimeTracker {
  constructor(
    private readonly m: ModuleContext,
    private readonly projectRepo: ProjectRepo,
    private readonly timer: CrmTimer
  ) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  /** Active projects, most recently touched first — the tray's «start timer» list. */
  recentActiveProjects(limit = 6): { id: string; title: string }[] {
    return this.db
      .select({ id: projects.id, title: projects.title })
      .from(projects)
      .where(and(isNull(projects.deletedAt), eq(projects.status, 'active')))
      .orderBy(desc(projects.updatedAt))
      .limit(limit)
      .all()
  }

  /** The running timer when it runs on a project (a card's timer is not a CRM one). */
  running(): RunningTimer | null {
    const run = this.timer.running()
    if (!run || run.entityType !== 'project') return null
    return { ...toEntry(run), projectTitle: run.title }
  }

  /** A project going to the trash stops its timer (or the next start elsewhere would bill it for days). */
  stopRunningOf(projectId: string): void {
    this.timer.stopFor({ type: 'project', id: projectId })
  }

  /** Minutes worked on live projects inside [from, to] (CRM overview). */
  minutesInRange(from: number, to: number): number {
    return this.timer.minutesInRange(from, to, 'project')
  }

  /** `time.update` / `remove` act on project records only. */
  private projectRecord(id: string): TimeRecord {
    const rec = this.timer.find(id)
    if (!rec || rec.entityType !== 'project') throw new NotFoundError('Запис часу', id)
    return rec
  }

  api(): TimeApi {
    return {
      list: async (args) => {
        const q = z
          .object({
            projectId: idArg.optional(),
            from: z.number().optional(),
            to: z.number().optional()
          })
          .parse(args ?? {})
        return this.timer
          .list({ type: 'project', id: q.projectId, from: q.from, to: q.to })
          .map(toEntry)
      },
      running: async () => this.running(),
      start: async (args) => {
        const { projectId, description } = z
          .object({ projectId: idArg, description: z.string().max(2000).optional() })
          .parse(args)
        this.projectRepo.rowOrThrow(projectId)
        this.timer.start({ type: 'project', id: projectId }, description)
        return this.running()!
      },
      stop: async () => {
        const rec = this.timer.stop()
        return rec ? toEntry(rec) : null
      },
      create: async (input) => {
        const data = timeEntryInputSchema.parse(input)
        this.projectRepo.rowOrThrow(data.projectId)
        const rec = this.timer.create({
          type: 'project',
          id: data.projectId,
          description: data.description,
          startedAt: data.startedAt,
          endedAt: data.endedAt ?? data.startedAt,
          billable: data.billable,
          fit: false
        })
        return toEntry(rec)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(timeEntryPatchSchema).parse(args)
        const cur = this.projectRecord(id)
        // One running timer at a time: reopening a finished entry would start a second one (hours counted twice).
        if (patch.endedAt === null && cur.endedAt !== null)
          throw new UserError('Завершений запис не можна знову запустити — почніть новий таймер')
        const { projectId, endedAt, ...rest } = patch
        if (projectId && projectId !== cur.entityId) {
          this.projectRepo.rowOrThrow(projectId)
          this.timer.reassign(id, { type: 'project', id: projectId })
        }
        return toEntry(this.timer.update(id, { ...rest, endedAt: endedAt ?? undefined }))
      },
      remove: async (id) => {
        // Gone already (a second click): nothing to do, as before.
        const rec = this.timer.find(idArg.parse(id))
        if (rec?.entityType === 'project') this.timer.remove(rec.id)
      }
    }
  }
}
