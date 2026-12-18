/**
 * Vacancies from the phone, through the jobs module as its page writes them: a new vacancy (the company — a card that
 * is still there, or the name as text), a change by the version the phone saw, a new stage (Vault puts its time on the
 * calendar and moves the vacancy's status forward, as on the computer). Nothing is deleted.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { guardTexts, sameVersion } from './edit-guard'
import { fields, made, patchOf, type Applied, type ApplyContext } from './types'

export const COMPANY_GONE = 'Компанії вже немає у Vault — виберіть іншу або впишіть назву'
export const APPLICATION_GONE = 'Вакансії вже немає у Vault — можливо, її видалено на комп’ютері'

async function company(ctx: ApplyContext, id: string | null | undefined): Promise<void> {
  if (id && !(await ctx.api.jobs.company(id))) throw new UserError(COMPANY_GONE)
}

export async function createApplication(
  ctx: ApplyContext,
  op: PhoneOpOf<'application.create'>
): Promise<Applied> {
  await company(ctx, op.companyId)
  return made('application', (await ctx.api.jobs.create(fields(op))).id)
}

export async function editApplication(
  ctx: ApplyContext,
  op: PhoneOpOf<'application.update'>
): Promise<Applied> {
  const a = ctx.api.jobs
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  await company(ctx, op.companyId)
  await a.update({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return made('application', op.id)
}

export async function createStage(
  ctx: ApplyContext,
  op: PhoneOpOf<'stage.create'>
): Promise<Applied> {
  if (!(await ctx.api.jobs.get(op.applicationId))) throw new UserError(APPLICATION_GONE)
  await ctx.api.jobs.addStage(fields(op))
  return made('application', op.applicationId)
}
