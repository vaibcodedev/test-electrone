/**
 * More of Фінанси from the phone through the finance modules' own writes: a regular payment added or changed (refused
 * when it changed on the computer since the phone's copy), a withdrawal from a platform, and the debt history entries
 * besides «Погашення» («Ще позичив», «Нараховано відсотки») — the ledger checks them as on the computer.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { editPatch } from '@shared/domain/phone/ops-edit'
import { UserError } from '../../../core/util'
import { DEBT_GONE } from './apply-finance'
import { guardTexts, sameVersion } from './edit-guard'
import { fields, type Applied, type ApplyContext } from './types'

export const PLATFORM_GONE =
  'Платформу не знайдено — можливо, її видалено на комп’ютері. Оновіть копію на телефоні'
export const PLATFORM_DIRECT = 'З прямих замовлень виплат немає — оберіть «Інше»'

export async function createSubscription(
  ctx: ApplyContext,
  op: PhoneOpOf<'subscription.create'>
): Promise<Applied> {
  const made = await ctx.api.finance.createSubscription(fields(op))
  return { ref: { type: 'subscription', id: made.id }, message: null }
}

export async function editSubscription(
  ctx: ApplyContext,
  op: PhoneOpOf<'subscription.update'>
): Promise<Applied> {
  const f = ctx.api.finance
  const found = (await f.subscriptions()).find((s) => s.id === op.id)
  const current = sameVersion(found, op.baseUpdatedAt)
  const patch = editPatch(op) as Partial<Omit<typeof op, 'type' | 'id' | 'baseUpdatedAt'>>
  await f.updateSubscription({ id: op.id, patch: await guardTexts(ctx, patch, current) })
  return { ref: { type: 'subscription', id: op.id }, message: null }
}

/** As the desktop dialog: a platform that still takes withdrawals; one currency — rate 1. */
export async function createWithdrawal(
  ctx: ApplyContext,
  op: PhoneOpOf<'withdrawal.create'>
): Promise<Applied> {
  if (op.platformId !== null) {
    const p = await ctx.api.platforms.get(op.platformId)
    if (!p) throw new UserError(PLATFORM_GONE)
    if (p.kind === 'direct') throw new UserError(PLATFORM_DIRECT)
  }
  const input = fields(op)
  const made = await ctx.api.finance.createWithdrawal({
    ...input,
    rate: op.currency === op.receivedCurrency ? 1 : op.rate
  })
  return { ref: { type: 'withdrawal', id: made.id }, message: null }
}

/** «Ще позичив» / «Нараховано відсотки»: as the desktop form sends them (no commission part, no month). */
export async function addDebtEntry(
  ctx: ApplyContext,
  op: PhoneOpOf<'debt.entry'>
): Promise<Applied> {
  const debt = await ctx.api.debts.get(op.debtId)
  if (!debt) throw new UserError(DEBT_GONE)
  const entry = await ctx.api.debts.addEntry({
    debtId: debt.id,
    kind: op.kind,
    at: op.at,
    amount: op.amount,
    charge: null,
    spent: null,
    spentCurrency: null,
    forMonth: null,
    note: op.note
  })
  return { ref: { type: 'debtEntry', id: entry.id }, message: null }
}
