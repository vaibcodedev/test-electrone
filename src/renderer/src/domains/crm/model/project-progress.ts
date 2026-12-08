import { differenceInCalendarDays } from 'date-fns'
import type { ProjectSummary } from '@shared/domain/crm'
import { fmtDay, fmtHours, fmtMoney, plural } from '@/lib/format/format'
import {
  budgetShareLabel,
  NOT_TRACKED,
  paidShareLabel,
  PRICE_MISSING,
  RETAINER_MISSING,
  share
} from './labels'

export interface ProjectProgress {
  /** The bar, only when there is something to measure (a price, a budget, billed months). */
  bar: { value: number; max: number; label: string } | null
  /** «50%», «71% · 42 год з 60 год», «вартість не вказана». */
  amount: string
  /** «до 20 грудня», «мав бути 2 грудня» (overdue: `warn` and the words), soon (≤ 3 days) — `soon`. */
  due: { text: string; tone?: 'warn' | 'soon' } | null
  /** The whole line with exact sums, for the tooltip. */
  full: string
}

const months = (n: number): string => `${n} ${plural(n, ['місяць', 'місяці', 'місяців'])}`

/** The money or time part of the line and its bar, by billing type. */
function measure(p: ProjectSummary): Omit<ProjectProgress, 'due'> {
  const none = (text: string): Omit<ProjectProgress, 'due'> => ({
    bar: null,
    amount: text,
    full: text
  })
  if (p.billing === 'fixed') {
    if (p.fixedPrice <= 0) return none(PRICE_MISSING)
    // The price itself is in the tooltip: the row already shows the money in its windows.
    return {
      bar: { value: p.paidAmount, max: p.fixedPrice, label: paidShareLabel(p) },
      amount: share(p.paidAmount, p.fixedPrice),
      full: `${paidShareLabel(p)} з ${fmtMoney(p.fixedPrice, p.currency)}`
    }
  }
  if (p.billing === 'hourly') {
    const budget = p.budgetHours > 0 ? fmtHours(p.budgetHours * 60) : ''
    if (p.trackedMinutes <= 0)
      return none(budget ? `${NOT_TRACKED} · бюджет ${budget}` : NOT_TRACKED)
    const hours = fmtHours(p.trackedMinutes)
    if (!budget) return { bar: null, amount: hours, full: `${hours} відстежено` }
    return {
      bar: { value: p.trackedMinutes / 60, max: p.budgetHours, label: budgetShareLabel(p) },
      amount: `${share(p.trackedMinutes, p.budgetHours * 60)} · ${hours} з ${budget}`,
      full: `${budgetShareLabel(p)}: ${hours} з ${budget}`
    }
  }
  if (p.billing === 'retainer') {
    if (p.fixedPrice <= 0) return none(RETAINER_MISSING)
    if (p.retainerMonths <= 0 || p.earnedAmount <= 0) return none('ще не нараховано')
    const pct = share(p.paidAmount, p.earnedAmount)
    const label = `Оплачено ${pct} нарахованого за ${months(p.retainerMonths)}`
    return {
      bar: { value: p.paidAmount, max: p.earnedAmount, label },
      amount: `${pct} за ${months(p.retainerMonths)}`,
      full: `${label}: ${fmtMoney(p.earnedAmount, p.currency)}`
    }
  }
  if (p.trackedMinutes <= 0) return none(NOT_TRACKED)
  const tracked = `${fmtHours(p.trackedMinutes)} відстежено`
  return { bar: null, amount: tracked, full: tracked }
}

/**
 * The middle of a project row: how far the work or the money has got, and the deadline. A live project (lead,
 * active) past its deadline says «мав бути …» in warn; three days or less before it — warn too.
 */
export function projectProgress(p: ProjectSummary, today: number): ProjectProgress {
  const m = measure(p)
  let due: ProjectProgress['due'] = null
  if (p.dueAt !== null) {
    const live = p.status === 'active' || p.status === 'lead'
    const days = differenceInCalendarDays(p.dueAt, today)
    if (live && days < 0) due = { text: `мав бути ${fmtDay(p.dueAt)}`, tone: 'warn' }
    else due = { text: `до ${fmtDay(p.dueAt)}`, tone: live && days <= 3 ? 'soon' : undefined }
  }
  return { ...m, due, full: due ? `${m.full} · ${due.text}` : m.full }
}
