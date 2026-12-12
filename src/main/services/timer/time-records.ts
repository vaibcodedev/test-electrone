import { and, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm'
import type { TimeRecord, TimerTarget, TimerType, TimeSource } from '@shared/domain/time'
import { timeRecords } from '../../db/schema'
import type { Orm } from '../../db/client'
import { minutesBetween, newId, now } from '../../core/util'

export type TimeRow = typeof timeRecords.$inferSelect

/** `timer.list` (one owner) or the CRM `time.list` without a project (every project). */
export interface OwnerQuery {
  type: TimerType
  id?: string
  from?: number
  to?: number
}

/** Under a minute = an accidental start/stop: such a record is not kept. */
export const ACCIDENTAL_MS = 60_000

export function toRecord(r: TimeRow, at = now()): TimeRecord {
  return {
    ...r,
    entityType: r.entityType as TimerType,
    source: r.source as TimeSource,
    minutes: r.endedAt === null ? minutesBetween(r.startedAt, at) : r.minutes
  }
}

/** The `time_records` table: rows in, rows out. Rules (one running timer, idle) live in TimerService. */
export class TimeRecordRepo {
  constructor(private readonly orm: () => Orm) {}

  private get db(): Orm {
    return this.orm()
  }

  /** Running rows, newest first (one at most once TimerService has reconciled). */
  open(): TimeRow[] {
    return this.db
      .select()
      .from(timeRecords)
      .where(isNull(timeRecords.endedAt))
      .orderBy(desc(timeRecords.startedAt))
      .all()
  }

  find(id: string): TimeRow | undefined {
    return this.db.select().from(timeRecords).where(eq(timeRecords.id, id)).get()
  }

  insert(values: {
    target: TimerTarget
    description: string
    startedAt: number
    endedAt: number | null
    billable: boolean
    source: TimeSource
  }): TimeRow {
    const { target, endedAt, startedAt } = values
    return this.db
      .insert(timeRecords)
      .values({
        id: newId(),
        entityType: target.type,
        entityId: target.id,
        description: values.description,
        startedAt,
        endedAt,
        minutes: endedAt === null ? 0 : minutesBetween(startedAt, endedAt),
        billable: values.billable,
        source: values.source,
        createdAt: now()
      })
      .returning()
      .get()
  }

  patch(id: string, set: Partial<Omit<TimeRow, 'id'>>): TimeRow {
    return this.db.update(timeRecords).set(set).where(eq(timeRecords.id, id)).returning().get()!
  }

  remove(id: string): void {
    this.db.delete(timeRecords).where(eq(timeRecords.id, id)).run()
  }

  /** Ends a running row at `at`; under a minute it is deleted instead (null). */
  close(row: TimeRow, at: number): TimeRow | null {
    const end = Math.max(at, row.startedAt)
    if (end - row.startedAt < ACCIDENTAL_MS) {
      this.remove(row.id)
      return null
    }
    return this.patch(row.id, { endedAt: end, minutes: minutesBetween(row.startedAt, end) })
  }

  /**
   * A record [from, to] would count twice with: another record of the same owner over any part of it, or the running
   * timer (any owner) whose time so far it covers. `exceptId` — the record being edited. Touching ends are no overlap.
   */
  clashWith(
    target: { type: string; id: string },
    from: number,
    to: number,
    exceptId: string | null,
    at: number
  ): TimeRow | undefined {
    return this.db
      .select()
      .from(timeRecords)
      .where(
        and(
          or(
            and(eq(timeRecords.entityType, target.type), eq(timeRecords.entityId, target.id)),
            isNull(timeRecords.endedAt)
          ),
          lte(timeRecords.startedAt, to - 1),
          or(isNull(timeRecords.endedAt), gte(timeRecords.endedAt, from + 1))
        )
      )
      .all()
      .find((r) => r.id !== exceptId && (r.endedAt ?? at) > from)
  }

  /** Records of one owner (or of every owner of the type), newest first. */
  list(q: OwnerQuery): TimeRow[] {
    return this.db
      .select()
      .from(timeRecords)
      .where(
        and(
          eq(timeRecords.entityType, q.type),
          q.id !== undefined ? eq(timeRecords.entityId, q.id) : undefined,
          q.from !== undefined ? gte(timeRecords.startedAt, q.from) : undefined,
          q.to !== undefined ? lte(timeRecords.startedAt, q.to) : undefined
        )
      )
      .orderBy(desc(timeRecords.startedAt))
      .all()
  }

  ofOwners(type: TimerType, ids: string[]): TimeRow[] {
    const rows: TimeRow[] = []
    // Chunks of 500: SQLite caps the number of bound variables in one statement.
    for (let i = 0; i < ids.length; i += 500) {
      rows.push(
        ...this.db
          .select()
          .from(timeRecords)
          .where(
            and(
              eq(timeRecords.entityType, type),
              inArray(timeRecords.entityId, ids.slice(i, i + 500))
            )
          )
          .all()
      )
    }
    return rows
  }

  /** Rows that touch [from, to] (running ones too), of one type or all. */
  overlapping(from: number, to: number, type?: TimerType): TimeRow[] {
    return this.db
      .select()
      .from(timeRecords)
      .where(
        and(
          type ? eq(timeRecords.entityType, type) : undefined,
          lte(timeRecords.startedAt, to),
          or(isNull(timeRecords.endedAt), gte(timeRecords.endedAt, from))
        )
      )
      .all()
  }

  /** The newest records of any owner (the tray's recent owners). */
  latest(limit: number): TimeRow[] {
    return this.db
      .select()
      .from(timeRecords)
      .orderBy(desc(timeRecords.startedAt))
      .limit(limit)
      .all()
  }

  /** «Видалити назавжди» of the owner; true — its running record went too. */
  clearFor(ref: { type: string; id: string }): boolean {
    const gone = this.db
      .delete(timeRecords)
      .where(and(eq(timeRecords.entityType, ref.type), eq(timeRecords.entityId, ref.id)))
      .returning({ endedAt: timeRecords.endedAt })
      .all()
    return gone.some((r) => r.endedAt === null)
  }
}
