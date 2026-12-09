import { and, inArray, isNull } from 'drizzle-orm'
import { devProjects } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { TimerOwner } from '../../services/timer/timer-targets'

/**
 * The timer's view of local projects. They are registry entities, but «Прибрати з Vault» purges them at once
 * (TrashService.purge clears their time); a row in the trash would not count as alive.
 */
export function devProjectTimerOwner(db: Orm): TimerOwner {
  const rows = (ids: string[]): { id: string; name: string }[] => {
    const out: { id: string; name: string }[] = []
    // Chunks of 500: SQLite caps the number of bound variables in one statement.
    for (let i = 0; i < ids.length; i += 500)
      out.push(
        ...db
          .select({ id: devProjects.id, name: devProjects.name })
          .from(devProjects)
          .where(and(inArray(devProjects.id, ids.slice(i, i + 500)), isNull(devProjects.deletedAt)))
          .all()
      )
    return out
  }
  return {
    liveIds: (ids) => new Set(rows(ids).map((r) => r.id)),
    titles: (ids) => new Map(rows(ids).map((r) => [r.id, r.name]))
  }
}
