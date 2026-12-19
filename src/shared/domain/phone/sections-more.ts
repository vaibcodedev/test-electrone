/**
 * Sections the phone got later (from beta.112): Проблеми, Календар, Дошки, Вакансії and Фриланс. The same rules as
 * sections.ts — an explicit list of fields per record, text only, enumerations as strings. Every one is optional in a
 * snapshot: an older Vault never sends them, an older phone app drops them unread.
 */
import { z } from 'zod'
import { favorite, id, num, record, str, ts } from './fields'
import { freelanceSectionSchemas } from './sections-freelance'

/** «Проблеми»: what went wrong and how it was solved. No local project: it never reaches the phone. */
export const problemSchema = z.object({
  ...record,
  favorite,
  title: str,
  solution: str,
  /** «Чому так». */
  cause: str,
  errorText: str,
  /** «Де»: the stack or area. */
  context: str,
  resolved: z.boolean()
})

/** Days of «Календар» a snapshot carries, from the start of the day it was made. */
export const CALENDAR_DAYS = 30

/**
 * One item of the calendar as Vault's page places it: an event of its own, or a dated record of another section the
 * phone is sent (a card's deadline, an interview, a payment…). `source` — CalendarItem['source']; `refType` / `refId` —
 * the record it opens (an event, a card, a vacancy…).
 */
export const calendarItemSchema = z.object({
  key: str,
  source: str,
  refType: str,
  refId: id,
  title: str,
  startAt: ts,
  endAt: ts.nullable(),
  allDay: z.boolean(),
  done: z.boolean(),
  color: str.nullable()
})

/** An event of the calendar's own (not one another section keeps in sync): what «Редагувати» changes. */
export const calendarEventSchema = z.object({
  ...record,
  title: str,
  description: str,
  startAt: ts,
  endAt: ts.nullable(),
  allDay: z.boolean(),
  /** Minutes before the start; null — none. Only shown: the phone never reminds. */
  remindMinutes: num.nullable(),
  remind2Minutes: num.nullable(),
  /** none | daily | weekly | monthly | yearly */
  recurrence: str
})

export const calendarSchema = z.object({
  /** The days the items cover: [from, to]. */
  from: ts,
  to: ts,
  items: z.array(calendarItemSchema),
  events: z.array(calendarEventSchema)
})

/** «Готово» cards per column a snapshot carries at most: the latest closed ones (the work in progress always goes). */
export const DONE_CARDS_MAX = 30

/** «Дошки»: live boards (not archived) with their columns in order and their cards. */
export const boardSchema = z.object({ ...record, favorite, title: str, description: str })

export const boardColumnSchema = z.object({
  id,
  boardId: id,
  title: str,
  /** A «Готово» column: its cards are done. */
  isDone: z.boolean()
})

export const cardSchema = z.object({
  ...record,
  boardId: id,
  columnId: id,
  title: str,
  description: str,
  /** none | low | medium | high | urgent */
  priority: str,
  dueAt: ts.nullable(),
  completedAt: ts.nullable(),
  checklistTotal: num,
  checklistDone: num,
  /** The card repeats. */
  repeats: z.boolean(),
  /** Its sub-tasks in order. Older Vaults send none: the counts alone, nothing to tick. */
  checks: z.array(z.object({ id, text: str, done: z.boolean() })).optional(),
  /**
   * Its rule (null — none): `freq` daily | weekly | monthly, `days` — ISO weekdays of a weekly one (1 = понеділок),
   * `day` — of a monthly one. Older Vaults send `repeats` alone: the rule changes on the computer.
   */
  repeat: z
    .object({ freq: str, days: z.array(num).optional(), day: num.optional() })
    .nullable()
    .optional()
})

export const boardsSchema = z.object({
  boards: z.array(boardSchema),
  columns: z.array(boardColumnSchema),
  cards: z.array(cardSchema)
})

/** Vacancies a snapshot carries at most: «Обране» first, then the newest (the page's order). */
export const APPLICATIONS_MAX = 300

/** «Вакансії»: applications without their job post and cover letter (they stay on the computer). */
export const applicationSchema = z.object({
  ...record,
  favorite,
  title: str,
  /** The company card's name or the free text. */
  company: str,
  companyId: id.nullable(),
  /** saved | applied | replied | test | interview | offer | accepted | rejected | no_reply | withdrawn */
  status: str,
  appliedAt: ts.nullable(),
  url: str,
  salaryMin: num.nullable(),
  salaryMax: num.nullable(),
  currency: str,
  /** remote | office | hybrid */
  format: str,
  location: str,
  contact: str,
  followUpAt: ts.nullable(),
  notes: str
})

/** A stage of a vacancy: an interview or a test task. */
export const stageSchema = z.object({
  id,
  updatedAt: ts,
  applicationId: id,
  /** screening | technical | test_task | hr | final | other */
  kind: str,
  title: str,
  at: ts.nullable(),
  durationMin: num,
  deadlineAt: ts.nullable(),
  /** planned | done | passed | failed | cancelled */
  status: str,
  /** A call link or an address. */
  location: str,
  interviewers: str,
  notes: str
})

export const jobsSchema = z.object({
  applications: z.array(applicationSchema),
  stages: z.array(stageSchema),
  /** The company cards by name: the choice list of the vacancy form. */
  companies: z.array(z.object({ id, name: str }))
})

export const moreSectionSchemas = {
  problems: z.array(problemSchema),
  calendar: calendarSchema,
  boards: boardsSchema,
  jobs: jobsSchema,
  ...freelanceSectionSchemas
} as const
