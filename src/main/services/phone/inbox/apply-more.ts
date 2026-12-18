/**
 * The phone's operations in the sections it got later (ops-more.ts): new records through the module's create, changes
 * through its update after edit-guard.ts (the version the phone saw, hidden links kept). Ids an operation names are
 * checked first.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { editPatch } from '@shared/domain/phone/ops-edit'
import { guardTexts, sameVersion } from './edit-guard'
import { fields, type Applied, type ApplyContext, type RecordRef } from './types'

const made = (type: RecordRef['type'], id: string, message: string | null = null): Applied => ({
  ref: { type, id },
  message
})

/** What an edit changes, typed as the module's patch takes it. */
const patchOf = <T extends { type: string }>(op: T): Partial<Omit<T, 'type' | 'id'>> =>
  editPatch(op) as Partial<Omit<T, 'type' | 'id'>>

export async function createProblem(
  ctx: ApplyContext,
  op: PhoneOpOf<'problem.create'>
): Promise<Applied> {
  return made('problem', (await ctx.api.problems.create(fields(op))).id)
}

export async function editProblem(
  ctx: ApplyContext,
  op: PhoneOpOf<'problem.update'>
): Promise<Applied> {
  const a = ctx.api.problems
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  await a.update({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return made('problem', op.id)
}
