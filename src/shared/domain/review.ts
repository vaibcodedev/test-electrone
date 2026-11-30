/** Weekly review: a snapshot of the week + your own summary and plan. */
import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, type EntitySummary } from './common'
import type { MoneyByCurrency } from './finance'

export interface WeekMetric {
  key: string
  label: string
  value: number
  previous: number
  /** How to format: count, minutes, percent. */
  unit: 'count' | 'minutes' | 'percent'
  /** Higher is better (for the trend arrow colour). */
  better: 'up' | 'down'
}

export interface WeekSection {
  id: 'work' | 'freelance' | 'jobs' | 'money' | 'learning' | 'code'
  title: string
  metrics: WeekMetric[]
}

export interface WeekSnapshot {
  weekStart: string // yyyy-mm-dd (Monday)
  from: number
  to: number
  sections: WeekSection[]
  money: {
    net: MoneyByCurrency
    expenses: MoneyByCurrency
    profit: MoneyByCurrency
    /** «Відкласти» of finance plans: put aside, not spent (missing in snapshots of older versions). */
    saved?: MoneyByCurrency
    /** Principal repaid on my debts: no expense (only interest is, inside `expenses`). Missing in older snapshots. */
    repaid?: MoneyByCurrency
  }
  /** Things still hanging: stale proposals, applications without answer, overdue cards, unpaid subscriptions. */
  pending: { title: string; items: (EntitySummary & { route?: string })[] }[]
  /** Finished this week (cards, checklists, contracts…). */
  done: EntitySummary[]
  /** `allDay` is missing in snapshots frozen by older versions. */
  upcoming: { title: string; at: number; route: string; allDay?: boolean }[]
}

export interface WeeklyReview {
  id: string
  weekStart: string
  snapshot: WeekSnapshot
  /** Your own words: what went well / badly. */
  summary: string
  /** Plan for the next week. */
  plan: string
  createdAt: number
  updatedAt: number
}

export const reviewNotesSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.string().max(MAX.note).optional(),
  plan: z.string().max(MAX.note).optional()
})
export type ReviewNotesInput = z.input<typeof reviewNotesSchema>

/** «Створити картки» from the week's plan. */
export const planCardsSchema = z.object({
  weekStart: reviewNotesSchema.shape.weekStart,
  columnId: idSchema,
  /** The chosen lines with the text the person saw: main refuses if the plan changed meanwhile. */
  tasks: z
    .array(z.object({ line: z.number().int().min(0), text: z.string().min(1).max(MAX.note) }))
    .min(1)
    .max(100)
})
export type PlanCardsInput = z.input<typeof planCardsSchema>
