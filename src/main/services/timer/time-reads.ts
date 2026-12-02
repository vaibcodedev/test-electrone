import type { EntityRef } from '@shared/domain/common'
import { ENTITY_META } from '@shared/entity-types'
import type { TimeRecord, TimerTarget, TimerType, TimeSummary } from '@shared/domain/time'
import type { DbContext } from '../../db/client'
import type { EntityRegistry } from '../../core/registry'
import { now, overlapMinutes } from '../../core/util'
import { TimeRecordRepo, toRecord, type OwnerQuery, type TimeRow } from './time-records'

/** Reading time records: lists, sums, minutes in a period (only owners that are not in the trash count there). */
export class TimeReads {
  protected readonly rows: TimeRecordRepo

  constructor(
    protected readonly ctx: DbContext,
    protected readonly registry: EntityRegistry
  ) {
    this.rows = new TimeRecordRepo(() => ctx.orm)
  }

  protected isLive(ref: EntityRef): boolean {
    return this.registry.liveIds(ref.type, [ref.id]).has(ref.id)
  }

  protected titleOf(ref: EntityRef): string {
    const [s] = this.registry.summarize([ref], { withDeleted: true })
    return s?.title || ENTITY_META[ref.type].label
  }

  protected targetOf(row: TimeRow): TimerTarget {
    return { type: row.entityType as TimerType, id: row.entityId }
  }

  isRunning(): boolean {
    return this.rows.open().length > 0
  }

  list(q: OwnerQuery): TimeRecord[] {
    const at = now()
    return this.rows.list(q).map((r) => toRecord(r, at))
  }

  find(id: string): TimeRecord | null {
    const row = this.rows.find(id)
    return row ? toRecord(row) : null
  }

  /** Records of many owners of one type (CRM money per project). */
  recordsOf(type: TimerType, ids: string[]): TimeRecord[] {
    const at = now()
    return this.rows.ofOwners(type, ids).map((r) => toRecord(r, at))
  }

  summary(target: TimerTarget): TimeSummary {
    const list = this.recordsOf(target.type, [target.id])
    return {
      totalMinutes: list.reduce((s, r) => s + r.minutes, 0),
      billableMinutes: list.filter((r) => r.billable).reduce((s, r) => s + r.minutes, 0),
      count: list.length
    }
  }

  /** Minutes worked inside [from, to] on live owners (of one type or all); a record over midnight counts its part. */
  minutesInRange(from: number, to: number, type?: TimerType): number {
    const at = now()
    const rows = this.rows.overlapping(from, to, type)
    const byType = new Map<TimerType, string[]>()
    for (const r of rows) {
      const t = r.entityType as TimerType
      byType.set(t, [...(byType.get(t) ?? []), r.entityId])
    }
    const live = new Set<string>()
    for (const [t, ids] of byType)
      for (const id of this.registry.liveIds(t, ids)) live.add(`${t}:${id}`)
    return rows
      .filter((r) => live.has(`${r.entityType}:${r.entityId}`))
      .reduce((s, r) => s + overlapMinutes(r, from, to, at), 0)
  }
}
