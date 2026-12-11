/**
 * Changes from the phone in Фінанси through the finance modules' own updates: their rules hold as on the computer (a
 * debt's kind for its direction, a plan's question that makes sense). Income and expenses have no version on the phone
 * (ops-edit.ts): the fields the phone saw must be what Vault has now, else the edit is refused.
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { editPatch } from '@shared/domain/phone/ops-edit'
import { UserError } from '../../../core/util'
import { guardTexts, sameVersion, shownText } from './edit-guard'
import type { Applied, ApplyContext } from './types'

export const MONEY_CHANGED =
  'Запис змінили або видалили на комп’ютері — оновіть копію на телефоні й повторіть правку'
export const DEBT_ROW = 'Відсотки й комісії за боргами змінюються лише в Боргах на комп’ютері'
export const REGULAR_ROW = 'Оплату регулярного платежу змінюють на комп’ютері'

const patchOf = <T extends { type: string }>(op: T): Partial<Omit<T, 'type' | 'id' | 'base'>> =>
  editPatch(op) as Partial<Omit<T, 'type' | 'id' | 'base'>>

/** The record as the phone saw it: every field of `base` the same now (texts as the phone's copy shows them). */
async function asShown<T extends object>(
  ctx: ApplyContext,
  current: T | undefined,
  base: Record<string, string | number>
): Promise<T> {
  if (!current) throw new UserError(MONEY_CHANGED)
  const now = current as Record<string, unknown>
  for (const [key, value] of Object.entries(base)) {
    const v = now[key]
    const same = typeof v === 'string' ? (await shownText(ctx, v)) === value : v === value
    if (!same) throw new UserError(MONEY_CHANGED)
  }
  return current
}

export async function editIncome(
  ctx: ApplyContext,
  op: PhoneOpOf<'income.update'>
): Promise<Applied> {
  const f = ctx.api.finance
  const found = (await f.incomes({ from: op.base.at, to: op.base.at })).find((i) => i.id === op.id)
  const current = await asShown(ctx, found, op.base)
  await f.updateIncome({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return { ref: { type: 'income', id: op.id }, message: null }
}

export async function editExpense(
  ctx: ApplyContext,
  op: PhoneOpOf<'expense.update'>
): Promise<Applied> {
  const f = ctx.api.finance
  const found = (await f.expenses({ from: op.base.at, to: op.base.at })).find((e) => e.id === op.id)
  if (found?.debtId) throw new UserError(DEBT_ROW)
  if (found?.subscriptionId) throw new UserError(REGULAR_ROW)
  const current = await asShown(ctx, found, op.base)
  await f.updateExpense({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return { ref: { type: 'expense', id: op.id }, message: null }
}

export async function editDebt(ctx: ApplyContext, op: PhoneOpOf<'debt.update'>): Promise<Applied> {
  const d = ctx.api.debts
  const current = sameVersion(await d.get(op.id), op.baseUpdatedAt)
  await d.update({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return { ref: { type: 'debt', id: op.id }, message: null }
}

export async function editPlan(ctx: ApplyContext, op: PhoneOpOf<'plan.update'>): Promise<Applied> {
  const p = ctx.api.plans
  const current = sameVersion(await p.get(op.id), op.baseUpdatedAt)
  await p.update({ id: op.id, patch: await guardTexts(ctx, patchOf(op), current) })
  return { ref: { type: 'finplan', id: op.id }, message: null }
}
