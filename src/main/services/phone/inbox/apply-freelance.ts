/**
 * «Фриланс» from the phone, through the freelance module as its pages write: a new proposal on a platform that is still
 * there (the status stamps — «надіслано», «відповіли» — as on the computer), a change of a proposal by the version
 * the phone saw, a new red flag, a new goal. Goals are changed and the portfolio is written on the computer only.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { PLATFORM_GONE } from './apply-records'
import { guardTexts, sameVersion } from './edit-guard'
import { fields, made, patchOf, type Applied, type ApplyContext } from './types'

export async function createProposal(
  ctx: ApplyContext,
  op: PhoneOpOf<'proposal.create'>
): Promise<Applied> {
  if (!(await ctx.api.platforms.get(op.platformId))) throw new UserError(PLATFORM_GONE)
  return made('proposal', (await ctx.api.proposals.create(fields(op))).id)
}

export async function editProposal(
  ctx: ApplyContext,
  op: PhoneOpOf<'proposal.update'>
): Promise<Applied> {
  const a = ctx.api.proposals
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  await a.update({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return made('proposal', op.id)
}

export async function createRedFlag(
  ctx: ApplyContext,
  op: PhoneOpOf<'redflag.create'>
): Promise<Applied> {
  return made('redflag', (await ctx.api.redflags.create(fields(op))).id)
}

/** A goal of «Цілі»; its platform (if any) still there. Vault counts its progress, as for one made on the computer. */
export async function createGoal(
  ctx: ApplyContext,
  op: PhoneOpOf<'goal.create'>
): Promise<Applied> {
  if (op.platformId && !(await ctx.api.platforms.get(op.platformId)))
    throw new UserError(PLATFORM_GONE)
  return made('goal', (await ctx.api.goals.create(fields(op))).id)
}
