/**
 * The phone's operations in the sections it got later (ops-more.ts): new records through the module's create, changes
 * through its update after edit-guard.ts (the version the phone saw, hidden links kept). Ids an operation names are
 * checked first. Problems and events here; boards, vacancies and freelance — their own files.
 */
import type { PhoneOp, PhoneOpOf } from '@shared/domain/phone/ops'
import { EVENT_END_ERROR, type MoreOpType } from '@shared/domain/phone/ops-more'
import type { EntityType } from '@shared/entity-types'
import { UserError } from '../../../core/util'
import { addSubtask, createCard, editCard, moveCard, tickCard } from './apply-boards'
import { createGoal, createProposal, createRedFlag, editProposal } from './apply-freelance'
import {
  createApplication,
  createCompany,
  createStage,
  editApplication,
  editStage
} from './apply-jobs'
import { guardTexts, sameVersion } from './edit-guard'
import { fields, made, patchOf, type Applied, type ApplyContext } from './types'

export const EVENT_OWNED =
  'Цю подію веде інший розділ (етап вакансії) — змініть її там, на комп’ютері'

/** What the windows reload after an operation (the same types the app's own writes announce). */
export const MORE_CHANGED: Record<MoreOpType, EntityType[]> = {
  'problem.create': ['problem'],
  'problem.update': ['problem'],
  'event.create': ['event'],
  'event.update': ['event'],
  'card.create': ['card'],
  'card.update': ['card'],
  'card.move': ['card'],
  'card.tick': ['card'],
  'card.subtask': ['card'],
  'application.create': ['application'],
  'application.update': ['application'],
  'stage.create': ['application', 'event'],
  'stage.update': ['application', 'event'],
  'company.create': ['company'],
  'proposal.create': ['proposal'],
  'proposal.update': ['proposal'],
  'redflag.create': ['redflag'],
  // A goal has no entity type of its own: «Цілі» reload with the freelance pages.
  'goal.create': ['proposal']
}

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

export async function createEvent(
  ctx: ApplyContext,
  op: PhoneOpOf<'event.create'>
): Promise<Applied> {
  return made('event', (await ctx.api.events.create(fields(op))).id)
}

/** The event's own fields; the end may not come before the start, as the desktop's dialog says. */
export async function editEvent(
  ctx: ApplyContext,
  op: PhoneOpOf<'event.update'>
): Promise<Applied> {
  const a = ctx.api.events
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  if (current.sourceType) throw new UserError(EVENT_OWNED)
  const patch = await guardTexts(ctx, patchOf(op), current)
  const start = patch.startAt ?? current.startAt
  const end = patch.endAt === undefined ? current.endAt : patch.endAt
  if (end !== null && end < start) throw new UserError(EVENT_END_ERROR)
  await a.update({ id: op.id, patch })
  return made('event', op.id)
}

/** One operation of ops-more.ts → the module that owns it. */
export async function applyMore(
  ctx: ApplyContext,
  op: Extract<PhoneOp, { type: MoreOpType }>
): Promise<Applied> {
  switch (op.type) {
    case 'problem.create':
      return createProblem(ctx, op)
    case 'problem.update':
      return editProblem(ctx, op)
    case 'event.create':
      return createEvent(ctx, op)
    case 'event.update':
      return editEvent(ctx, op)
    case 'card.create':
      return createCard(ctx, op)
    case 'card.update':
      return editCard(ctx, op)
    case 'card.move':
      return moveCard(ctx, op)
    case 'card.tick':
      return tickCard(ctx, op)
    case 'card.subtask':
      return addSubtask(ctx, op)
    case 'application.create':
      return createApplication(ctx, op)
    case 'application.update':
      return editApplication(ctx, op)
    case 'stage.create':
      return createStage(ctx, op)
    case 'stage.update':
      return editStage(ctx, op)
    case 'company.create':
      return createCompany(ctx, op)
    case 'proposal.create':
      return createProposal(ctx, op)
    case 'proposal.update':
      return editProposal(ctx, op)
    case 'redflag.create':
      return createRedFlag(ctx, op)
    case 'goal.create':
      return createGoal(ctx, op)
  }
}
