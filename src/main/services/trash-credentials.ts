import { isNotNull } from 'drizzle-orm'
import type { TrashItem } from '@shared/domain/system'
import type { EntityType } from '@shared/entity-types'
import type { Orm } from '../db/client'
import type { EntityRegistry } from '../core/registry'

/**
 * What a permanent deletion from the trash takes along besides the records: the accesses (passwords, keys) of clients
 * and projects, deleted by the FK cascade. Counts only — a secret never leaves main (descriptor `credentialsOnPurge`).
 */

/** Each client / project on the page with how many of its own accesses go with it. */
export function withCredentials(registry: EntityRegistry, items: TrashItem[]): TrashItem[] {
  const byType = new Map<EntityType, string[]>()
  for (const i of items)
    if (registry.get(i.type).credentialsOnPurge)
      byType.set(i.type, [...(byType.get(i.type) ?? []), i.id])
  if (!byType.size) return items
  const counts = new Map<string, number>()
  for (const [type, ids] of byType)
    for (const [id, list] of registry.get(type).credentialsOnPurge?.(ids) ?? [])
      counts.set(`${type}:${id}`, list.length)
  return items.map((i) => {
    const n = counts.get(`${i.type}:${i.id}`)
    return n ? { ...i, credentialCount: n } : i
  })
}

/** Accesses «Очистити кошик» deletes with the clients and projects in it; one owned by both counts once. */
export function trashCredentialCount(orm: Orm, registry: EntityRegistry): number {
  const gone = new Set<string>()
  for (const d of registry.all()) {
    if (!d.credentialsOnPurge) continue
    const ids = (
      orm.select({ id: d.table.id }).from(d.table).where(isNotNull(d.table.deletedAt)).all() as {
        id: string
      }[]
    ).map((r) => r.id)
    for (const list of d.credentialsOnPurge(ids).values()) for (const id of list) gone.add(id)
  }
  return gone.size
}
