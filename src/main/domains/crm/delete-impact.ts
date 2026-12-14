import { isNull } from 'drizzle-orm'
import { boards, credentials, payments, projects } from '../../db/schema'
import type { Orm } from '../../db/client'
import { idsOwnedBy, impactParts, type ImpactPart } from '../../core/delete-impact'

/**
 * A client: its own accesses go with it (FK cascade on purge, passwords and keys included); its projects stay, only
 * without the client (FK `set null`). The accesses of those projects stay with them.
 */
export function clientImpact(orm: Orm, ids: string[]): ImpactPart[] {
  return impactParts(
    { kind: 'credential', ids: idsOwnedBy(orm, credentials, credentials.clientId, ids) },
    {
      kind: 'project',
      ids: idsOwnedBy(orm, projects, projects.clientId, ids, isNull(projects.deletedAt)),
      detach: true
    }
  )
}

/** A project: its accesses and payment stages go with it (FK cascade); its boards stay, without the project. */
export function projectImpact(orm: Orm, ids: string[]): ImpactPart[] {
  return impactParts(
    { kind: 'credential', ids: idsOwnedBy(orm, credentials, credentials.projectId, ids) },
    { kind: 'payment', ids: idsOwnedBy(orm, payments, payments.projectId, ids) },
    {
      kind: 'board',
      ids: idsOwnedBy(orm, boards, boards.projectId, ids, isNull(boards.deletedAt)),
      detach: true
    }
  )
}
