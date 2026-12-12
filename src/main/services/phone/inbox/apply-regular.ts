/**
 * Regular incomes and payments from the phone through the finance module's own writes: a new regular income, a change
 * of one (refused when it changed on the computer since the phone's copy) and the marks «Отримано» / «Оплачено».
 *
 * A mark only marks, as a tick in a run: it never takes a mark off (that removes the income or the expense — done on
 * the computer) and never changes one already there — the computer's mark stays as it is, with its amount.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { editPatch } from '@shared/domain/phone/ops-edit'
import { occurrenceMonth } from '@shared/domain/finance'
import { UserError } from '../../../core/util'
import { guardTexts, RECORD_GONE, sameVersion } from './edit-guard'
import { fields, type Applied, type ApplyContext } from './types'

export const REGULAR_GONE = 'Регулярний дохід не знайдено — можливо, його видалено на комп’ютері'
export const PAYMENT_GONE = 'Регулярний платіж не знайдено — можливо, його видалено на комп’ютері'
export const NOT_EXPECTED =
  'Цього разу на комп’ютері виплата не очікується — розклад змінили. Оновіть копію на телефоні'
export const NOT_DUE =
  'У цьому місяці платіж не очікується — його змінили на комп’ютері. Оновіть копію на телефоні'
export const CURRENCY_CHANGED =
  'Валюту змінили на комп’ютері — оновіть копію на телефоні й позначте ще раз'
export const MARKED_THERE = 'Уже позначено на комп’ютері — суму лишили як там'

export async function createRegularIncome(
  ctx: ApplyContext,
  op: PhoneOpOf<'regular-income.create'>
): Promise<Applied> {
  const made = await ctx.api.finance.createRegularIncome(fields(op))
  return { ref: { type: 'regularIncome', id: made.id }, message: null }
}

export async function editRegularIncome(
  ctx: ApplyContext,
  op: PhoneOpOf<'regular-income.update'>
): Promise<Applied> {
  const f = ctx.api.finance
  const found = (await f.regularIncomes()).find((r) => r.id === op.id)
  const current = sameVersion(found, op.baseUpdatedAt)
  const patch = editPatch(op) as Partial<Omit<typeof op, 'type' | 'id' | 'baseUpdatedAt'>>
  await f.updateRegularIncome({ id: op.id, patch: await guardTexts(ctx, patch, current) })
  return { ref: { type: 'regularIncome', id: op.id }, message: null }
}

export async function receiveRegularIncome(
  ctx: ApplyContext,
  op: PhoneOpOf<'regular-income.receive'>
): Promise<Applied> {
  const f = ctx.api.finance
  const regular = (await f.regularIncomes()).find((r) => r.id === op.id)
  if (!regular) throw new UserError(REGULAR_GONE)
  const month = occurrenceMonth(op.key)
  const row = (await f.regularIncomeMonth({ month })).find(
    (r) => r.id === op.id && r.key === op.key
  )
  // Already received (on the computer, or this phone's mark reached it before): the computer's record stays.
  if (row?.incomeId)
    return {
      ref: { type: 'income', id: row.incomeId },
      message: row.receivedAmount === op.amount ? null : MARKED_THERE
    }
  if (!row) throw new UserError(NOT_EXPECTED)
  if (regular.currency !== op.currency) throw new UserError(CURRENCY_CHANGED)
  await f.setRegularIncomeReceived({ id: op.id, key: op.key, received: true, amount: op.amount })
  const made = (await f.regularIncomeMonth({ month })).find(
    (r) => r.id === op.id && r.key === op.key
  )
  if (!made?.incomeId) throw new UserError(RECORD_GONE)
  return { ref: { type: 'income', id: made.incomeId }, message: null }
}

export async function paySubscription(
  ctx: ApplyContext,
  op: PhoneOpOf<'subscription.pay'>
): Promise<Applied> {
  const f = ctx.api.finance
  const sub = (await f.subscriptions()).find((s) => s.id === op.id)
  if (!sub) throw new UserError(PAYMENT_GONE)
  const row = (await f.subscriptionMonth({ month: op.month })).find((r) => r.id === op.id)
  if (row?.expenseId)
    return {
      ref: { type: 'expense', id: row.expenseId },
      message: row.paidAmount === op.amount ? null : MARKED_THERE
    }
  if (!row) throw new UserError(NOT_DUE)
  if (sub.currency !== op.currency) throw new UserError(CURRENCY_CHANGED)
  await f.setSubscriptionPaid({ id: op.id, month: op.month, paid: true, amount: op.amount })
  const made = (await f.subscriptionMonth({ month: op.month })).find((r) => r.id === op.id)
  if (!made?.expenseId) throw new UserError(RECORD_GONE)
  return { ref: { type: 'expense', id: made.expenseId }, message: null }
}
