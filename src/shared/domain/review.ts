/** Weekly review: a snapshot of the week + your own summary and plan. */
import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, type EntitySummary } from './common'
import type { BaseMoney, MoneyByCurrency } from './finance'
import type { TimeByEntry } from './time'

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
    /**
     * The same three as one number each in the base currency, at the rate of each operation's day (convert.ts).
     * Missing in snapshots of older versions (they show the sums by currency).
     */
    inBase?: { income: BaseMoney; spent: BaseMoney; profit: BaseMoney }
  }
  /** Things still hanging: stale proposals, applications without answer, overdue cards, unpaid subscriptions. */
  /** `route` and `kind`: rows that are no record of their own (regular payments) open a page and say what they are. */
  pending: { title: string; items: (EntitySummary & { route?: string; kind?: string })[] }[]
  /** Finished this week (cards, checklists, contracts…). */
  done: EntitySummary[]
  /**
   * Set when the week had ended before this snapshot was built (a past week opened later): «Висить» is the state on
   * that day, not during the week.
   */
  asOf?: number
  /** From today on only (a past week's «next week» drops what has passed). `allDay` is missing in older snapshots. */
  upcoming: { title: string; at: number; route: string; allDay?: boolean }[]
  /** «Час за дошками й проєктами», most minutes first. Missing in snapshots frozen by older versions. */
  timeBy?: TimeByEntry[]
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

/** Metrics that have a weekly series (keys of `WeekMetric`); new ones are added in main only. */
export const SERIES_KEYS = ['cardsDone', 'checksDone', 'minutes', 'ideas', 'notes'] as const
export type SeriesKey = (typeof SERIES_KEYS)[number]

export const WEEK_SERIES_DEFAULT = 8
export const weekSeriesSchema = z.object({
  /** How many weeks, ending with the current one. */
  weeks: z.number().int().min(2).max(12).optional()
})
export type WeekSeriesInput = z.input<typeof weekSeriesSchema>

/** Numbers per week for the mini-graphs: `weeks` are Mondays (yyyy-mm-dd), oldest first; each series has one value per week. */
export interface WeekSeries {
  weeks: string[]
  series: Record<string, number[]>
}
