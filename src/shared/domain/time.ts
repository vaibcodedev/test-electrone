/** The app-wide timer: one running timer, time records on any record of a timer type, the idle question. */

import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, patchOf, timestampSchema } from './common'

/**
 * Types a timer can run on. A new one is one entry here (and its owner gets a TimerButton): never a type kept
 * from AI (`aiPrivate`) — the timer pill shows the record's title.
 */
export const TIMER_TYPES = ['card', 'project'] as const
export type TimerType = (typeof TIMER_TYPES)[number]

export const timerTargetSchema = z.object({ type: z.enum(TIMER_TYPES), id: idSchema })
export type TimerTarget = z.infer<typeof timerTargetSchema>

/** timer — ▶/■; manual — «Вручну»; crm — copied from the CRM log before the app-wide timer. */
export const TIME_SOURCES = ['timer', 'manual', 'crm'] as const
export type TimeSource = (typeof TIME_SOURCES)[number]

/** Without a mouse or keyboard this long (or locked, asleep, Vault closed) — «Вас не було N хв». */
export const IDLE_THRESHOLD_MS = 10 * 60_000

/** A timer running this long is most likely forgotten: the tray says so once. */
export const FORGOTTEN_TIMER_MS = 12 * 3600_000

export const timerStartSchema = timerTargetSchema.extend({
  description: z.string().max(MAX.short).optional()
})
export type TimerStart = z.input<typeof timerStartSchema>

export const timeRecordInputSchema = z.object({
  type: z.enum(TIMER_TYPES),
  id: idSchema,
  description: z.string().max(MAX.short).default(''),
  startedAt: timestampSchema,
  endedAt: timestampSchema,
  billable: z.boolean().default(true)
})
export type TimeRecordInput = z.input<typeof timeRecordInputSchema>
export type TimeRecordData = z.output<typeof timeRecordInputSchema>

/** A record's own fields; the owner never changes (a stretch of work on a card stays the card's). */
export const timeRecordPatchSchema = patchOf(
  z.object({
    description: z.string().max(MAX.short),
    startedAt: timestampSchema,
    endedAt: timestampSchema,
    billable: z.boolean()
  })
)
export type TimeRecordPatch = z.input<typeof timeRecordPatchSchema>

export const timeListQuerySchema = timerTargetSchema.extend({
  from: timestampSchema.optional(),
  to: timestampSchema.optional()
})
export type TimeListQuery = z.input<typeof timeListQuerySchema>

export interface TimeRecord {
  id: string
  entityType: TimerType
  entityId: string
  description: string
  startedAt: number
  /** null — the running timer. */
  endedAt: number | null
  /** Running: minutes so far. */
  minutes: number
  billable: boolean
  source: TimeSource
  createdAt: number
}

/** Away from the computer while the timer ran: asked on return, answered by `timer.idleAnswer`. */
export interface PendingIdle {
  /** When the person left (last input, lock, sleep, or the last sign of life of a closed Vault). */
  since: number
  /** When they came back: «Відкинути» cuts exactly [since, until] — the work after the return stays. */
  until: number
  minutes: number
  /** idle — no input / locked / asleep; closed — Vault itself was not running. */
  reason: 'idle' | 'closed'
}

export interface ActiveTimer extends TimeRecord {
  /** The owner's title (pill, tray). */
  title: string
  pendingIdle: PendingIdle | null
}

export interface TimeSummary {
  totalMinutes: number
  billableMinutes: number
  count: number
}
