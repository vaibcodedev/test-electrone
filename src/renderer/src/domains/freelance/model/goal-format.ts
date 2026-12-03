import { differenceInCalendarDays, isSameMonth } from 'date-fns'
import type { Goal, GoalMetric, GoalProgress } from '@shared/domain/freelance'
import type { Currency } from '@shared/domain/crm'
import { fmtDate, fmtMoney, fmtNumber, fmtPercent, plural } from '@/lib/format/format'
import { GOAL_METRIC_LABEL } from './labels'

/** `currency` — from `GoalProgress.currency` (server picks it); USD only when nothing is known. */
export function formatGoalValue(
  metric: GoalMetric,
  value: number,
  currency?: Currency | null
): string {
  if (metric === 'net_income') return fmtMoney(value, currency ?? 'USD')
  if (metric === 'reply_rate' || metric === 'hire_rate') return fmtPercent(value)
  return fmtNumber(Math.round(value))
}

export function goalTitle(g: Pick<Goal, 'title' | 'metric' | 'period'>): string {
  return (
    g.title.trim() ||
    `${GOAL_METRIC_LABEL[g.metric]} за ${g.period === 'week' ? 'тиждень' : 'місяць'}`
  )
}

export interface GoalStatus {
  label: string
  variant: 'success' | 'warn' | 'soft'
}

/** Done / behind (period >70% over, progress <50%) / in progress. */
export function goalStatus(g: GoalProgress, now: number): GoalStatus {
  if (g.ratio >= 1) return { label: 'Виконано', variant: 'success' }
  const span = Math.max(1, g.periodEnd - g.periodStart)
  const elapsed = (now - g.periodStart) / span
  if (elapsed > 0.7 && g.ratio < 0.5) return { label: 'Відстає', variant: 'warn' }
  return { label: 'У процесі', variant: 'soft' }
}

/** «23–29 листопада»; across months «30 листопада – 6 грудня». */
export function periodRange(start: number, end: number): string {
  return isSameMonth(start, end)
    ? `${fmtDate(start, 'd')}–${fmtDate(end, 'd MMMM')}`
    : `${fmtDate(start, 'd MMMM')} – ${fmtDate(end, 'd MMMM')}`
}

/** What is still missing, as a noun: «Ще 7 відгуків», not a bare «Ще 7». Money and % carry their own unit. */
const COUNT_FORMS: Partial<Record<GoalMetric, [string, string, string]>> = {
  proposals: ['відгук', 'відгуки', 'відгуків'],
  replies: ['відповідь', 'відповіді', 'відповідей'],
  contracts: ['контракт', 'контракти', 'контрактів']
}

/** «Ще 8 відгуків · залишилось 4 дні» / «… · останній день». */
export function goalRemaining(g: GoalProgress, now: number): string {
  const remaining = Math.max(0, g.target - g.current)
  const forms = COUNT_FORMS[g.metric]
  // `periodEnd` is the last millisecond of the period: 0 calendar days ahead means today is the last one.
  const daysAfterToday = Math.max(0, differenceInCalendarDays(g.periodEnd, now))
  const daysLeft = daysAfterToday + 1
  const what = `Ще ${formatGoalValue(g.metric, remaining, g.currency)}${forms ? ` ${plural(Math.round(remaining), forms)}` : ''}`
  const when =
    daysAfterToday > 0
      ? `залишилось ${daysLeft} ${plural(daysLeft, ['день', 'дні', 'днів'])}`
      : 'останній день'
  return `${what} · ${when}`
}
