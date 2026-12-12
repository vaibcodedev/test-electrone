/** Row types, labels and the money/time helpers shared by the parts of the CRM module. */
import type { Client, Currency, Payment, PaymentStatus, Project } from '@shared/domain/crm'
import { clients, credentials, payments, projects } from '../../db/schema'
import type { SoftRepository } from '../../core/soft-repository'
import { addDays, localDayNumber, now, startOfDay } from '../../core/util'

export type ClientRow = typeof clients.$inferSelect
export type ProjectRow = typeof projects.$inferSelect
export type PaymentRow = typeof payments.$inferSelect
export type CredentialRow = typeof credentials.$inferSelect
export type ClientRepo = SoftRepository<ClientRow, Client>
export type ProjectRepo = SoftRepository<ProjectRow, Project>

export const round2 = (n: number): number => Math.round(n * 100) / 100

/** Money per currency (never converted). */
export type Money = Partial<Record<Currency, number>>

export function addMoney(map: Money, currency: Currency, amount: number): void {
  map[currency] = round2((map[currency] ?? 0) + amount)
}

/** A retainer that ended: its months stop at its end date («Ретейнер до»), not at today. */
export const FINISHED_STATUSES: readonly string[] = ['done', 'cancelled']

/** A project's pauses: the current one (`pausedAt`, while «На паузі») and the days of the earlier ones. */
export interface Pauses {
  pausedAt: number | null
  pausedDays: number
}

const NO_PAUSES: Pauses = { pausedAt: null, pausedDays: 0 }

/**
 * Months a retainer has been billed: every started month counted from its start day (started 31 January — the second
 * month begins on 28/29 February, not on 1 February) until due/now. A finished retainer
 * without an end date (finished before the end date was filled in on finishing) stops at its last change
 * (`changedAt`): the moment of finishing isn't stored, and it is no later than that.
 * Paused time is never billed: a paused one stops at `pausedAt` (none stored — at its last change), and the days of
 * earlier pauses move the end back, so after a pause the months go on from where they stopped (no catching up).
 */
export function monthsBilled(
  start: number,
  due: number | null,
  status: string,
  at = Date.now(),
  changedAt = at,
  pauses: Pauses = NO_PAUSES
): number {
  if (status === 'lead') return 0
  let end = Math.min(at, due ?? (FINISHED_STATUSES.includes(status) ? changedAt : at))
  if (status === 'paused') end = Math.min(end, pauses.pausedAt ?? changedAt)
  end = addDays(end, -pauses.pausedDays)
  if (end < start) return 0
  const a = new Date(start)
  const b = new Date(end)
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
  // The start day in the end's month (a shorter month — its last day): before it, that month has not begun yet.
  const anniversary = Math.min(
    a.getDate(),
    new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate()
  )
  return months + (b.getDate() < anniversary ? 0 : 1)
}

/**
 * The pause columns after a status change — the only place they are written (Projects.create / update: the form, the
 * menus, the phone, the import). Going «На паузі» stamps the moment; leaving it adds the paused calendar days that
 * fall inside the billed span (from the start to «Ретейнер до») and clears the moment.
 */
export function pauseChange(
  prev: Pick<ProjectRow, 'status' | 'pausedAt' | 'pausedDays' | 'updatedAt'> | null,
  next: { status: string; start: number; dueAt: number | null },
  at = now()
): Partial<Pauses> {
  const wasPaused = prev?.status === 'paused'
  const paused = next.status === 'paused'
  if (paused && !wasPaused) return { pausedAt: at }
  if (!prev || paused || !wasPaused) return {}
  const from = Math.max(prev.pausedAt ?? prev.updatedAt, next.start)
  const to = Math.min(at, next.dueAt ?? at)
  const days = to > from ? localDayNumber(to) - localDayNumber(from) : 0
  return { pausedAt: null, pausedDays: prev.pausedDays + days }
}

export function toPayment(r: PaymentRow): Payment {
  const open = r.status === 'expected' || r.status === 'invoiced'
  return {
    ...r,
    currency: r.currency as Currency,
    status: r.status as PaymentStatus,
    // A term is a day: the due day itself is still on time, overdue from the next one (the date picker gives 00:00).
    overdue: open && r.dueAt !== null && r.dueAt < startOfDay(now())
  }
}
