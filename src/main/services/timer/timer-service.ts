import type { EntityType } from '@shared/entity-types'
import {
  DEFAULT_IDLE_MINUTES,
  idleThresholdMs,
  type ActiveTimer,
  type PendingIdle,
  type TimeRecord,
  type TimeRecordData,
  type TimeRecordPatch,
  type TimerTarget,
  type TimerType
} from '@shared/domain/time'
import type { DbContext } from '../../db/client'
import type { EntityRegistry } from '../../core/registry'
import type { EventBus } from '../../core/event-bus'
import { log } from '../../core/logger'
import { minutesBetween, now, NotFoundError, UserError } from '../../core/util'
import { fmtDateTime } from '@shared/dates'
import { toRecord, type TimeRow } from './time-records'
import { TimeReads } from './time-reads'
import { TimerTargets, type TimerOwners } from './timer-targets'

/** Where the timer tells the windows (and the tray, through data:changed) that it changed. */
export type TimerBus = Pick<EventBus, 'emit' | 'dataChanged'>

/** The last sign of life of Vault while a timer ran (config, outside the database): the «Vault був закритий» gap. */
export interface AliveStore {
  get(): number | null
  set(ts: number): void
}

const BAD_RANGE = 'Кінець раніше за початок — виправте дату'

/**
 * The app-wide timer: one running record at most (start stops the previous one in the same transaction), time
 * records of any record of a timer type, the idle question. Owners in the trash keep their records (hours come back
 * with «Відновити»), a purge clears them. Titles and descriptions never go to the log.
 */
export class TimerService extends TimeReads {
  private pending: PendingIdle | null = null
  private readonly listeners = new Set<() => void>()

  constructor(
    private readonly deps: {
      ctx: DbContext
      registry: EntityRegistry
      bus: TimerBus
      alive?: AliveStore
      /** Modules' own answers about their records (local projects, checklist templates). */
      owners?: TimerOwners
      /** «Налаштування → Таймер»: the idle threshold in ms, null — never asked. */
      idleMs?: () => number | null
    }
  ) {
    super(deps.ctx, new TimerTargets(deps.registry, deps.owners))
  }

  /** Away this long → «Вас не було N хв»; null — the question is off (the idle watch reads it too). */
  idleThresholdMs(): number | null {
    return this.deps.idleMs ? this.deps.idleMs() : idleThresholdMs(DEFAULT_IDLE_MINUTES)
  }

  /** The running timer as it is in the database: no side effects. */
  current(): ActiveTimer | null {
    const [row] = this.rows.open()
    if (!row) return null
    return {
      ...toRecord(row),
      title: this.titleOf(this.targetOf(row)),
      pendingIdle: this.pending
    }
  }

  /** The running timer; one whose owner went to the trash (a card of a deleted board) is closed first. */
  running(): ActiveTimer | null {
    const [row] = this.rows.open()
    if (row && !this.isLive(this.targetOf(row))) {
      const gone = this.targets.deletedAt(this.targetOf(row))
      this.deps.ctx.tx(() => this.rows.close(row, gone ?? now()))
      this.pending = null
      log.info('[timer] closed: the owner is gone', row.entityType)
      this.changed([row.entityType as TimerType])
    }
    return this.current()
  }

  /* ───────────── writing ───────────── */

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private changed(types: TimerType[]): void {
    this.deps.bus.emit('timer:changed', this.current())
    // A local project is no registry entity: its windows refresh on timer:changed alone.
    this.deps.bus.dataChanged([
      ...new Set(types.filter((t): t is Extract<TimerType, EntityType> => t !== 'devProject'))
    ])
    for (const cb of this.listeners) cb()
  }

  /** The same hours are never counted twice: a manual record may not lie over another one of its owner or the timer. */
  private requireNoOverlap(
    target: TimerTarget,
    from: number,
    to: number,
    exceptId: string | null
  ): void {
    const at = now()
    const other = this.rows.clashWith(target, from, to, exceptId, at)
    if (!other) return
    const running = other.endedAt === null
    throw new UserError(
      running
        ? `Цей час уже рахує запущений таймер (з ${fmtDateTime(other.startedAt)}) — зупиніть його або змініть початок чи кінець.`
        : `Цей час перетинається з іншим записом (${fmtDateTime(other.startedAt)} – ${fmtDateTime(other.endedAt!)}) — змініть початок чи кінець.`
    )
  }

  private requireLive(target: TimerTarget): void {
    if (!this.isLive(target)) throw new NotFoundError(target.type, target.id)
  }

  /** Closes every running row; the last one kept (null — none, or under a minute). */
  private closeOpen(at: number): { closed: TimeRow | null; types: TimerType[] } {
    let closed: TimeRow | null = null
    const types: TimerType[] = []
    for (const r of this.rows.open()) {
      types.push(r.entityType as TimerType)
      closed = this.rows.close(r, at) ?? closed
    }
    return { closed, types }
  }

  start(target: TimerTarget, description?: string): ActiveTimer {
    this.requireLive(target)
    const refusal = this.targets.refusal(target)
    if (refusal) throw new UserError(refusal)
    const types = this.deps.ctx.tx(() => {
      const at = now()
      const { types } = this.closeOpen(at)
      this.rows.insert({
        target,
        description: description?.trim() ?? '',
        startedAt: at,
        endedAt: null,
        billable: true,
        source: 'timer'
      })
      return types
    })
    this.pending = null
    this.beat()
    this.changed([...types, target.type])
    return this.current()!
  }

  stop(): TimeRecord | null {
    const { closed, types } = this.deps.ctx.tx(() => this.closeOpen(now()))
    this.pending = null
    if (types.length) this.changed(types)
    return closed ? toRecord(closed) : null
  }

  /** The owner goes to the trash: its timer stops (or the next start elsewhere would bill it for days). */
  stopFor(target: TimerTarget): void {
    const mine = this.rows.open().filter((r) => r.entityId === target.id)
    if (!mine.length) return
    const at = now()
    this.deps.ctx.tx(() => mine.forEach((r) => this.rows.close(r, at)))
    this.pending = null
    this.changed([target.type])
  }

  create(input: TimeRecordData): TimeRecord {
    const target = { type: input.type, id: input.id }
    this.requireLive(target)
    if (input.endedAt < input.startedAt) throw new UserError(BAD_RANGE)
    this.requireNoOverlap(target, input.startedAt, input.endedAt, null)
    const row = this.rows.insert({
      target,
      description: input.description,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      billable: input.billable,
      source: 'manual'
    })
    this.changed([target.type])
    return toRecord(row)
  }

  update(id: string, patch: TimeRecordPatch): TimeRecord {
    const cur = this.rows.find(id)
    if (!cur) throw new NotFoundError('Запис часу', id)
    const startedAt = patch.startedAt ?? cur.startedAt
    const endedAt = patch.endedAt ?? cur.endedAt
    if (endedAt !== null && endedAt < startedAt) throw new UserError(BAD_RANGE)
    if (patch.startedAt !== undefined || patch.endedAt !== undefined)
      this.requireNoOverlap(
        { type: cur.entityType as TimerType, id: cur.entityId },
        startedAt,
        endedAt ?? now(),
        id
      )
    const row = this.rows.patch(id, {
      ...patch,
      minutes: endedAt === null ? 0 : minutesBetween(startedAt, endedAt)
    })
    if (cur.endedAt === null && endedAt !== null) this.pending = null
    this.changed([cur.entityType as TimerType])
    return toRecord(row)
  }

  /** Moves a finished or running record to another owner (CRM: an entry put on the wrong project). */
  reassign(id: string, target: TimerTarget): TimeRecord {
    const cur = this.rows.find(id)
    if (!cur) throw new NotFoundError('Запис часу', id)
    this.requireLive(target)
    const row = this.rows.patch(id, { entityType: target.type, entityId: target.id })
    this.changed([cur.entityType as TimerType, target.type])
    return toRecord(row)
  }

  remove(id: string): void {
    const cur = this.rows.find(id)
    if (!cur) return
    this.rows.remove(id)
    if (cur.endedAt === null) this.pending = null
    this.changed([cur.entityType as TimerType])
  }

  /**
   * «Видалити назавжди» of the owner (TrashService) or a local project removed from Vault: inside the caller's
   * transaction. A running timer that went with it is announced (the pill and the tray let it go).
   */
  clearFor(ref: { type: string; id: string }): void {
    if (!this.rows.clearFor(ref)) return
    this.pending = null
    this.changed([])
  }

  /* ───────────── idle ───────────── */

  /**
   * Back after being away [since, until] while the timer ran: kept until answered (an earlier unanswered stretch
   * grows into one question). The windows ask «Вас не було N хв».
   */
  reportIdle(since: number, until: number, reason: PendingIdle['reason']): void {
    const [row] = this.rows.open()
    if (!row) return
    const from = Math.max(since, row.startedAt)
    const start = this.pending ? Math.min(this.pending.since, from) : from
    const threshold = this.idleThresholdMs()
    if (threshold === null || until - start < threshold) return
    this.pending = {
      since: start,
      until,
      minutes: Math.round((until - start) / 60_000),
      reason: this.pending?.reason === 'closed' ? 'closed' : reason
    }
    log.info('[timer] away', reason, this.pending.minutes, 'min')
    this.deps.bus.emit('timer:idle', this.pending)
    this.changed([row.entityType as TimerType])
  }

  /** «Залишити» keeps the time; «Відкинути N хв» ends the record when they left and starts a new one at the return. */
  answerIdle(discard: boolean): ActiveTimer | null {
    const idle = this.pending
    this.pending = null
    const [row] = this.rows.open()
    if (!idle || !row) {
      if (idle) this.changed([])
      return this.current()
    }
    if (discard) {
      this.deps.ctx.tx(() => {
        this.rows.close(row, idle.since)
        this.rows.insert({
          target: this.targetOf(row),
          description: row.description,
          startedAt: Math.max(idle.until, row.startedAt),
          endedAt: null,
          billable: row.billable,
          source: 'timer'
        })
      })
      log.info('[timer] away time discarded', idle.minutes, 'min')
    }
    this.changed([row.entityType as TimerType])
    return this.current()
  }

  /** Once a minute while a timer runs: the last moment Vault was alive. */
  beat(): void {
    if (this.deps.alive && this.isRunning()) this.deps.alive.set(now())
  }

  /** On startup with a running timer: Vault was closed (or asleep) longer than the idle threshold → the question. */
  checkClosedGap(): void {
    const last = this.deps.alive?.get()
    const [row] = this.rows.open()
    if (!row || !last || last < row.startedAt) return
    const at = now()
    const threshold = this.idleThresholdMs()
    if (threshold !== null && at - last > threshold) this.reportIdle(last, at, 'closed')
  }

  /**
   * Startup: more than one running row (an older version, a crash between two writes) — the newest stays, the
   * others end where it started; a running row whose owner is gone is closed.
   */
  reconcile(): void {
    const open = this.rows.open()
    if (open.length > 1) {
      const [newest, ...rest] = open
      this.deps.ctx.tx(() => rest.forEach((r) => this.rows.close(r, newest.startedAt)))
      log.warn('[timer] several running records: kept the newest, closed', rest.length)
    }
    this.running()
  }
}
