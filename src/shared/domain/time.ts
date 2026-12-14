/** The app-wide timer: one running timer, time records on any record of a timer type, the idle question. */

import { z } from 'zod'
import { ENTITY_META } from '../entity-types'
import { MAX } from './limits'
import { idSchema, patchOf, timestampSchema } from './common'

/**
 * Types a timer can run on. A new one is one entry here (and its owner gets a TimerButton): never a type kept
 * from AI (`aiPrivate`) — the timer pill shows the record's title. `checklist` — runs only (main refuses a
 * template); `devProject` — a local project, outside the entity registry (main's TimerTargets know its rows).
 */
export const TIMER_TYPES = ['card', 'project', 'checklist', 'devProject'] as const
export type TimerType = (typeof TIMER_TYPES)[number]

export const isTimerType = (type: string): type is TimerType =>
  (TIMER_TYPES as readonly string[]).includes(type)

/** Where the record of a timer opens (pill, tray, dashboard): a local project is no registry entity. */
export function timerRoute(target: { type: TimerType; id: string }): string {
  return target.type === 'devProject'
    ? `/dev?open=${target.id}`
    : ENTITY_META[target.type].route(target.id)
}

export const timerTargetSchema = z.object({ type: z.enum(TIMER_TYPES), id: idSchema })
export type TimerTarget = z.infer<typeof timerTargetSchema>

/** timer — ▶/■; manual — «Вручну»; crm — copied from the CRM log before the app-wide timer. */
export const TIME_SOURCES = ['timer', 'manual', 'crm'] as const
export type TimeSource = (typeof TIME_SOURCES)[number]

/**
 * «Налаштування → Таймер»: without a mouse or keyboard this many minutes (or locked, asleep, Vault closed) —
 * «Вас не було N хв». 0 — never asked.
 */
export const IDLE_CHOICES = [0, 5, 10, 15, 30] as const
export type IdleMinutes = (typeof IDLE_CHOICES)[number]
export const DEFAULT_IDLE_MINUTES: IdleMinutes = 10

/** The idle threshold in ms, null — the question is off. */
export const idleThresholdMs = (minutes: number): number | null =>
  minutes > 0 ? minutes * 60_000 : null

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
  billable: z.boolean().default(true),
  /** A bare duration («30 хв», no from–to): the record slides back to the nearest free stretch instead of being refused. */
  fit: z.boolean().default(false)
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

/** «Підсумки тижня → Час за дошками й проєктами»: minutes of one group (a board, a project, «Чек-листи»…). */
export interface TimeByEntry {
  /** `board:<id>`, `project:<id>`, `devProject:<id>`, `checklists`, `other`. */
  key: string
  label: string
  minutes: number
}
