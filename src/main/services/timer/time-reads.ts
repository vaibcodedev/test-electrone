import type { TimeRecord, TimerTarget, TimerType, TimeSummary } from '@shared/domain/time'
import type { DbContext } from '../../db/client'
import { now, overlapMinutes } from '../../core/util'
import { TimeRecordRepo, toRecord, type OwnerQuery, type TimeRow } from './time-records'
import type { TimerTargets } from './timer-targets'

/** An owner's minutes inside a period (`minutesByOwner`). */
export interface OwnerMinutes extends TimerTarget {
  minutes: number
}

/** A recent owner of the timer with its title (the tray's «Почати таймер»). */
export interface TimerChoice extends TimerTarget {
  title: string
}

/** Reading time records: lists, sums, minutes in a period (only owners that are not in the trash count there). */
export class TimeReads {
  protected readonly rows: TimeRecordRepo

  constructor(
    protected readonly ctx: DbContext,
    protected readonly targets: TimerTargets
  ) {
    this.rows = new TimeRecordRepo(() => ctx.orm)
  }

  protected isLive(ref: TimerTarget): boolean {
    return this.targets.isLive(ref)
  }

  protected titleOf(ref: TimerTarget): string {
    return this.targets.title(ref)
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

  /** Keeps the rows whose owner is alive (not in the trash, a local project not removed). */
  private live(rows: TimeRow[]): TimeRow[] {
    const byType = new Map<TimerType, string[]>()
    for (const r of rows) {
      const t = r.entityType as TimerType
      byType.set(t, [...(byType.get(t) ?? []), r.entityId])
    }
    const live = new Set<string>()
    for (const [t, ids] of byType)
      for (const id of this.targets.liveIds(t, [...new Set(ids)])) live.add(`${t}:${id}`)
    return rows.filter((r) => live.has(`${r.entityType}:${r.entityId}`))
  }

  /** Rows that touch [from, to] (running ones too) on live owners: the weekly review's series. */
  liveRows(from: number, to: number, type?: TimerType): TimeRow[] {
    return this.live(this.rows.overlapping(from, to, type))
  }

  /** Minutes worked inside [from, to] on live owners (of one type or all); a record over midnight counts its part. */
  minutesInRange(from: number, to: number, type?: TimerType): number {
    const at = now()
    return this.liveRows(from, to, type).reduce((s, r) => s + overlapMinutes(r, from, to, at), 0)
  }

  /** Minutes inside [from, to] per live owner, the parts of records over the edges included. */
  minutesByOwner(from: number, to: number): OwnerMinutes[] {
    const at = now()
    const out = new Map<string, OwnerMinutes>()
    for (const r of this.liveRows(from, to)) {
      const key = `${r.entityType}:${r.entityId}`
      const cur = out.get(key) ?? { ...this.targetOf(r), minutes: 0 }
      cur.minutes += overlapMinutes(r, from, to, at)
      out.set(key, cur)
    }
    return [...out.values()].filter((o) => o.minutes > 0)
  }

  /** Titles of owners (`type:id` → title): the weekly review names its groups with them. */
  titlesOf(refs: TimerTarget[]): Map<string, string> {
    return this.targets.titles(refs)
  }

  /** The last `limit` live owners that had a timer or a manual record, newest first, with titles. */
  recent(limit: number): TimerChoice[] {
    const seen = new Set<string>()
    const picked: TimerTarget[] = []
    for (const r of this.live(this.rows.latest(200))) {
      const key = `${r.entityType}:${r.entityId}`
      if (seen.has(key)) continue
      seen.add(key)
      picked.push(this.targetOf(r))
      if (picked.length === limit) break
    }
    const titles = this.targets.titles(picked)
    return picked.map((t) => ({ ...t, title: titles.get(`${t.type}:${t.id}`) ?? '' }))
  }
}
