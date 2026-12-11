/**
 * Фінанси from the phone through the finance modules' own writes: their rules hold as on the computer (a repayment
 * over the balance is refused unless `overpay`, the ledger checks every row, interest never becomes an expense).
 * What the desktop form puts in by itself is put in here the same way (a repayment's month and commission).
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { fields, type Applied, type ApplyContext } from './types'

/** yyyy-mm of a moment, local time (as finance/money.ts). */
function monthKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export const DEBT_GONE = 'Борг не знайдено — можливо, його видалено на комп’ютері'
export const PLAN_GONE = 'Фінплан не знайдено — можливо, його видалено на комп’ютері'

export async function createIncome(
  ctx: ApplyContext,
  op: PhoneOpOf<'income.create'>
): Promise<Applied> {
  return {
    ref: { type: 'income', id: (await ctx.api.finance.createIncome(fields(op))).id },
    message: null
  }
}

export async function createExpense(
  ctx: ApplyContext,
  op: PhoneOpOf<'expense.create'>
): Promise<Applied> {
  return {
    ref: { type: 'expense', id: (await ctx.api.finance.createExpense(fields(op))).id },
    message: null
  }
}

export async function createDebt(
  ctx: ApplyContext,
  op: PhoneOpOf<'debt.create'>
): Promise<Applied> {
  return { ref: { type: 'debt', id: (await ctx.api.debts.create(fields(op))).id }, message: null }
}

/**
 * «Погашення»: the month it counts for and an installment's commission default as in the desktop form
 * (useEntryDraft): the payment's month for a debt with monthly payments; the commission once for the month the
 * payment counts for. The desktop form opens on today, whose month is also its default payment month; the phone's
 * operation may reach Vault in a later month, so the month here is the payment's own, never the moment it is applied.
 */
export async function repayDebt(ctx: ApplyContext, op: PhoneOpOf<'debt.repay'>): Promise<Applied> {
  const debt = await ctx.api.debts.get(op.debtId)
  if (!debt) throw new UserError(DEBT_GONE)
  const monthly = debt.kind === 'card' || debt.kind === 'installment' || debt.minPayment !== null
  const forMonth = op.forMonth !== undefined ? op.forMonth : monthKey(op.at)
  let charge = op.charge
  if (charge === undefined) {
    charge = null
    if (debt.kind === 'installment') {
      const month = forMonth ?? monthKey(op.at)
      const feeTaken = (await ctx.api.debts.history(debt.id)).some(
        (h) => h.kind === 'repay' && (h.forMonth ?? monthKey(h.at)) === month && (h.charge ?? 0) > 0
      )
      if (!feeTaken) charge = debt.monthlyFee
    }
  }
  const entry = await ctx.api.debts.addEntry({
    debtId: debt.id,
    kind: 'repay',
    at: op.at,
    amount: op.amount,
    charge,
    forMonth: monthly ? forMonth : null,
    note: op.note,
    overpay: op.overpay
  })
  return { ref: { type: 'debtEntry', id: entry.id }, message: null }
}

export async function createPlan(
  ctx: ApplyContext,
  op: PhoneOpOf<'plan.create'>
): Promise<Applied> {
  return {
    ref: { type: 'finplan', id: (await ctx.api.plans.create(fields(op))).id },
    message: null
  }
}

export async function contribute(
  ctx: ApplyContext,
  op: PhoneOpOf<'plan.contribute'>
): Promise<Applied> {
  if (!(await ctx.api.plans.get(op.planId))) throw new UserError(PLAN_GONE)
  const c = await ctx.api.plans.contribute(fields(op))
  return { ref: { type: 'contribution', id: c.id }, message: null }
}
