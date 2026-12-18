/**
 * What the phone may add and change in the sections it got later (sections-more.ts): one strict schema per operation,
 * cut from the desktop's own schema (`.pick`), so the limits and the defaults are the desktop's. Changes carry the
 * version the phone saw (`baseUpdatedAt`, ops-edit.ts); nothing here deletes. No tags, files or pictures.
 */
import { z } from 'zod'
import { idSchema, patchOf, timestampSchema } from '../common'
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

/** Every operation of this file, for the union in ops.ts. */
export const MORE_OPS = [problemCreateOp, problemUpdateOp] as const

type MoreOp = z.output<(typeof MORE_OPS)[number]>
export type MoreOpInput = z.input<(typeof MORE_OPS)[number]>
export type MoreOpType = MoreOp['type']

export const MORE_OP_SECTION: Record<MoreOpType, PhoneSection> = {
  'problem.create': 'problems',
  'problem.update': 'problems'
}

export const MORE_OP_LABEL: Record<MoreOpType, string> = {
  'problem.create': 'Нова проблема',
  'problem.update': 'Зміна проблеми'
}

export const isMoreOp = <T extends { type: string }>(op: T): op is Extract<T, MoreOpInput> =>
  Object.hasOwn(MORE_OP_SECTION, op.type)

/** The line that names the record (phoneOpTitle), or '' — the label alone. */
export function moreOpTitle(op: MoreOpInput): string {
  switch (op.type) {
    case 'problem.create':
      return op.title
    case 'problem.update':
      return op.title ?? ''
  }
}
