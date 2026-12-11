/**
 * Time timed on the phone: its timer runs on the phone alone (from the moment of «Старт», so closing the app or being
 * offline changes nothing) and «Стоп» sends the finished stretch here. Vault keeps it as a time record of that CRM
 * project or checklist run, as «Вручну» on the computer would; minutes are rounded the same way there.
 */
import { z } from 'zod'
import { idSchema, timestampSchema } from '../common'

/** Under a minute is an accidental start/stop: the computer doesn't keep it either (time-records.ts). */
export const PHONE_TIME_MIN_MS = 60_000
/** A stretch longer than a day is a forgotten timer, not work: the phone asks to stop it before this. */
export const PHONE_TIME_MAX_MS = 24 * 3600_000

const stretch = {
  /** The project's or the run's id. */
  id: idSchema,
  startedAt: timestampSchema,
  endedAt: timestampSchema
}

const sane = (o: { startedAt: number; endedAt: number }): boolean =>
  o.endedAt - o.startedAt >= PHONE_TIME_MIN_MS && o.endedAt - o.startedAt <= PHONE_TIME_MAX_MS

const SANE = { message: 'from a minute to a day', path: ['endedAt'] }

export const projectTimeOp = z
  .object({ type: z.literal('project.time'), ...stretch })
  .refine(sane, SANE)

export const checklistTimeOp = z
  .object({ type: z.literal('checklist.time'), ...stretch })
  .refine(sane, SANE)

/** The two operations of the phone's timer (they have no form: «Старт» and «Стоп» make them). */
export const PHONE_TIME_OPS = ['project.time', 'checklist.time'] as const
export type PhoneTimeOpType = (typeof PHONE_TIME_OPS)[number]

export const isTimeOp = (type: string): type is PhoneTimeOpType =>
  (PHONE_TIME_OPS as readonly string[]).includes(type)
