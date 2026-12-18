/**
 * What the phone may add and change in the sections it got later (sections-more.ts): one strict schema per operation,
 * cut from the desktop's own schema (`.pick`), so the limits and the defaults are the desktop's. Changes carry the
 * version the phone saw (`baseUpdatedAt`, ops-edit.ts); nothing here deletes. No tags, files or pictures.
 */
import { z } from 'zod'
import { idSchema, patchOf, timestampSchema } from '../common'
import { cardInputSchema } from '../boards'
import { eventInputSchema } from '../calendar'
import { problemInputSchema } from '../problems'
import type { PhoneSection } from './snapshot'

/** The record and the version of it the phone saw. */
const seen = { id: idSchema, baseUpdatedAt: timestampSchema }

/** A problem with its solution: the name and the solution are enough to write it down quickly. */
export const problemCreateOp = problemInputSchema
  .pick({
    title: true,
    solution: true,
    cause: true,
    errorText: true,
    context: true,
    resolved: true
  })
  .extend({ type: z.literal('problem.create') })

export const problemUpdateOp = patchOf(problemCreateOp.omit({ type: true }))
  .extend({ type: z.literal('problem.update'), ...seen })
  .strict()

export const EVENT_END_ERROR = 'Кінець раніше за початок — виправте дату'

/** An event as the desktop's dialog makes it (no colour or tags); the reminders are Vault's, the phone never rings. */
const eventFields = eventInputSchema.pick({
  title: true,
  description: true,
  startAt: true,
  endAt: true,
  allDay: true,
  remindMinutes: true,
  remind2Minutes: true,
  recurrence: true
})

export const eventCreateOp = eventFields
  .extend({ type: z.literal('event.create') })
  .refine((e) => e.endAt === null || e.endAt >= e.startAt, {
    error: EVENT_END_ERROR,
    path: ['endAt']
  })

/** The event's own fields; one another section keeps in sync (an interview) changes there, not here. */
export const eventUpdateOp = patchOf(eventFields)
  .extend({ type: z.literal('event.update'), ...seen })
  .strict()

/** A card in a column of a board, as the board's «+» makes it (no tags, sub-tasks or repeat). */
export const cardCreateOp = cardInputSchema
  .pick({
    boardId: true,
    columnId: true,
    title: true,
    description: true,
    priority: true,
    dueAt: true
  })
  .extend({ type: z.literal('card.create') })

export const cardUpdateOp = patchOf(
  cardInputSchema.pick({ title: true, description: true, priority: true, dueAt: true })
)
  .extend({ type: z.literal('card.update'), ...seen })
  .strict()

/**
 * A card to another column of its board (to the end of it, as a drop there): into «Готово» — done. `fromColumnId` —
 * where the phone saw it: moved on the computer since — refused; already there — nothing to do.
 */
export const cardMoveOp = z
  .object({
    type: z.literal('card.move'),
    id: idSchema,
    fromColumnId: idSchema,
    columnId: idSchema
  })
  .strict()

/** Every operation of this file, for the union in ops.ts. */
export const MORE_OPS = [
  problemCreateOp,
  problemUpdateOp,
  eventCreateOp,
  eventUpdateOp,
  cardCreateOp,
  cardUpdateOp,
  cardMoveOp
] as const

type MoreOp = z.output<(typeof MORE_OPS)[number]>
export type MoreOpInput = z.input<(typeof MORE_OPS)[number]>
export type MoreOpType = MoreOp['type']

export const MORE_OP_SECTION: Record<MoreOpType, PhoneSection> = {
  'problem.create': 'problems',
  'problem.update': 'problems',
  'event.create': 'calendar',
  'event.update': 'calendar',
  'card.create': 'boards',
  'card.update': 'boards',
  'card.move': 'boards'
}

export const MORE_OP_LABEL: Record<MoreOpType, string> = {
  'problem.create': 'Нова проблема',
  'problem.update': 'Зміна проблеми',
  'event.create': 'Нова подія',
  'event.update': 'Зміна події',
  'card.create': 'Нова картка',
  'card.update': 'Зміна картки',
  'card.move': 'Картку перенесено'
}

export const isMoreOp = <T extends { type: string }>(
  op: T
): op is Extract<T, { type: MoreOpType }> => Object.hasOwn(MORE_OP_SECTION, op.type)

/** The line that names the record (phoneOpTitle), or '' — the label alone. */
export function moreOpTitle(op: MoreOpInput): string {
  switch (op.type) {
    case 'problem.create':
    case 'event.create':
    case 'card.create':
      return op.title
    case 'problem.update':
    case 'event.update':
    case 'card.update':
      return op.title ?? ''
    case 'card.move':
      return ''
  }
}
