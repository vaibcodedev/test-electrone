import { eq, isNotNull } from 'drizzle-orm'
import { IMPACT_KINDS, type ImpactItem, type ImpactKind } from '@shared/domain/system'
import type { EntityRef } from '@shared/domain/common'
import type { EntityType } from '@shared/entity-types'
import type { Orm } from '../db/client'
import { attachments, timeRecords } from '../db/schema'
import type { EntityRegistry } from '../core/registry'
import { idsOwnedBy, type ImpactPart } from '../core/delete-impact'

/**
 * What deleting records takes along (`trash.impact`): each descriptor's own `deleteImpact`, plus the time records and
 * files of the records and their `dependents` (cleared by every purge, whatever the type). Rows are collected by id,
 * so an access owned by a client and its project, both in the trash, counts once. Counts only leave main.
 * `detach: false` («Очистити кошик») leaves out what merely stays without the record.
 */
export function deleteImpact(
  orm: Orm,
  registry: EntityRegistry,
  records: Map<EntityType, string[]>,
  opts: { detach: boolean }
): ImpactItem[] {
  const found = new Map<string, Set<string>>()
  const add = (p: ImpactPart): void => {
    if (p.detach && !opts.detach) return
    const key = p.detach ? `${p.kind}~` : p.kind
    const set = found.get(key) ?? new Set<string>()
    for (const id of p.ids) set.add(id)
    found.set(key, set)
  }
  const traced = new Map<EntityType, Set<string>>()
  const trace = (type: EntityType, id: string): void => {
    const set = traced.get(type) ?? new Set<string>()
    set.add(id)
    traced.set(type, set)
  }
  for (const [type, ids] of records) {
    if (!ids.length) continue
    const d = registry.get(type)
    for (const p of d.deleteImpact?.(ids) ?? []) add(p)
    for (const id of ids) {
      trace(type, id)
      for (const dep of d.dependents?.(id) ?? []) trace(dep.type, dep.id)
    }
  }
  for (const [type, set] of traced) {
    const ids = [...set]
    add({
      kind: 'time',
      ids: idsOwnedBy(orm, timeRecords, timeRecords.entityId, ids, eq(timeRecords.entityType, type))
    })
    add({
      kind: 'file',
      ids: idsOwnedBy(orm, attachments, attachments.entityId, ids, eq(attachments.entityType, type))
    })
  }
  const items: ImpactItem[] = []
  const take = (kind: ImpactKind, detach: boolean): void => {
    const n = found.get(detach ? `${kind}~` : kind)?.size ?? 0
    if (n) items.push(detach ? { kind, count: n, detach: true } : { kind, count: n })
  }
  for (const kind of IMPACT_KINDS) take(kind, false)
  for (const kind of IMPACT_KINDS) take(kind, true)
  return items
}

/** Of one record (live or in the trash; unknown — nothing), or without `ref` of everything in the trash. */
export function impactOf(orm: Orm, registry: EntityRegistry, ref?: EntityRef): ImpactItem[] {
  if (ref) {
    if (!registry.findRow(ref, { withDeleted: true })) return []
    return deleteImpact(orm, registry, new Map([[ref.type, [ref.id]]]), { detach: true })
  }
  const trashed = new Map<EntityType, string[]>()
  for (const d of registry.all()) {
    const rows = orm
      .select({ id: d.table.id })
      .from(d.table)
      .where(isNotNull(d.table.deletedAt))
      .all() as { id: string }[]
    if (rows.length)
      trashed.set(
        d.type,
        rows.map((r) => r.id)
      )
  }
  return deleteImpact(orm, registry, trashed, { detach: false })
}
