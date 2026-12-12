/** Row types, labels and the money/time helpers shared by the parts of the CRM module. */
import type { Client, Currency, Payment, PaymentStatus, Project } from '@shared/domain/crm'
import { clients, credentials, payments, projects } from '../../db/schema'
import type { SoftRepository } from '../../core/soft-repository'
import { now, startOfDay } from '../../core/util'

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

/**
 * Months a retainer has been billed: every started month counted from its start day (started 31 January — the second
 * month begins on 28/29 February, not on 1 February) until due/now. A finished retainer
 * without an end date (finished before the end date was filled in on finishing) stops at its last change
 * (`changedAt`): the moment of finishing isn't stored, and it is no later than that.
 */
export function monthsBilled(
  start: number,
  due: number | null,
  status: string,
  at = Date.now(),
  changedAt = at
): number {
  if (status === 'lead') return 0
  const end = Math.min(at, due ?? (FINISHED_STATUSES.includes(status) ? changedAt : at))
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
