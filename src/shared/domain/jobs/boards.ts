/** Job boards and daily check-ins. */

import { z } from 'zod'
import { MAX } from '../limits'
import { hexColorSchema, idSchema, patchOf, urlSchema } from '../common'

/* ───────────── Job boards & daily check-ins ───────────── */

export const jobBoardInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX.label),
  url: urlSchema.default(''),
  color: hexColorSchema.default(null),
  /** Applications per day to aim for; 0 = "just check it daily". */
  dailyTarget: z.number().int().min(0).max(100).default(1),
  /** Days of week it is tracked (0 = Sunday … 6 = Saturday). */
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).default([1, 2, 3, 4, 5]),
  active: z.boolean().default(true),
  notes: z.string().max(MAX.note).default('')
})

export const jobBoardPatchSchema = patchOf(jobBoardInputSchema)

export type JobBoardInput = z.input<typeof jobBoardInputSchema>

export type JobBoardPatch = z.input<typeof jobBoardPatchSchema>

export interface JobBoard {
  id: string
  name: string
  url: string
  color: string | null
  dailyTarget: number
  weekdays: number[]
  active: boolean
  notes: string
  position: number
  createdAt: number
  updatedAt: number
}

/** One board on one day: applications made + manual check mark. */
export interface BoardDay {
  boardId: string
  day: string // yyyy-mm-dd
  applied: number
  checked: boolean
  /** Target met: applied ≥ target, or manually checked. */
  done: boolean
  expected: boolean
}

export interface DailyBoard extends JobBoard {
  today: BoardDay
  /** Consecutive expected days done, ending today (or yesterday if today is not done yet). */
  streak: number
  history: BoardDay[]
}

export const checkinSchema = z.object({
  boardId: idSchema,
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checked: z.boolean(),
  note: z.string().max(MAX.line).default('')
})

export type CheckinInput = z.input<typeof checkinSchema>
