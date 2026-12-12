import { fmtDateTime } from '@shared/dates'
import { now, UserError } from '../../core/util'
import type { TimeRecordRepo, TimeRow } from './time-records'

/** The owner of a stored record, as `clashWith` takes it. */
export const ownerOf = (r: TimeRow): { type: string; id: string } => ({
  type: r.entityType,
  id: r.entityId
})

/**
 * The same hours are never counted twice: a manual record (new or edited) may not lie over another record of its owner
 * or over the running timer. `exceptId` — the record being edited.
 */
export function assertNoClash(
  rows: TimeRecordRepo,
  owner: { type: string; id: string },
  from: number,
  to: number,
  exceptId: string | null
): void {
  const other = rows.clashWith(owner, from, to, exceptId, now())
  if (!other) return
  throw new UserError(
    other.endedAt === null
      ? `Цей час уже рахує запущений таймер (з ${fmtDateTime(other.startedAt)}) — зупиніть його або змініть початок чи кінець.`
      : `Цей час перетинається з іншим записом (${fmtDateTime(other.startedAt)} – ${fmtDateTime(other.endedAt)}) — змініть початок чи кінець.`
  )
}
