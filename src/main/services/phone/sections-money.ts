/**
 * More of Фінанси for the phone (sections-finance.ts), read through the same API methods the app's pages call:
 * «Виплати з платформ» (`finance.withdrawals`) and «Гроші на платформах» (`finance.overview`) for Доходи, «На життя»
 * (`finance.living`) for Витрати, a debt's history (`debts.history`) for Борги.
 */
import type { SectionData } from '@shared/domain/phone/snapshot'
import { DEBT_HISTORY_MAX } from '@shared/domain/phone/sections-money'
import type { PhoneSources } from './sources'

type S = PhoneSources
type Income = SectionData<'income'>
type Expenses = SectionData<'expenses'>
type DebtItem = SectionData<'debts'>['items'][number]

/** The withdrawals dated in the range, newest first, with their platform's name. */
export async function withdrawalsIn(
  src: S,
  range: { from: number; to: number }
): Promise<NonNullable<Income['withdrawals']>> {
  const names = new Map(
    (await src.platforms.list({ includeArchived: true })).map((p) => [p.id, p.name])
  )
  return (await src.finance.withdrawals(range)).map((w) => ({
    id: w.id,
    platformId: w.platformId,
    platformName: w.platformId ? (names.get(w.platformId) ?? null) : null,
    amount: w.amount,
    currency: w.currency,
    fee: w.fee,
    rate: w.rate,
    receivedCurrency: w.receivedCurrency,
    received: w.received,
    method: w.method,
    at: w.at,
    note: w.note
  }))
}

/** «Гроші на платформах», as the Фінанси overview counts them. */
export async function platformBalances(src: S): Promise<NonNullable<Income['platforms']>> {
  return (await src.finance.overview()).platformBalances.map((b) => ({
    platformId: b.platformId,
    name: b.name,
    currency: b.currency,
    balance: b.balance
  }))
}

/** «На життя» of each month the phone can switch to; none when no limit is set. */
export async function livingMonths(
  src: S,
  months: readonly { month: string }[]
): Promise<NonNullable<Expenses['living']>> {
  if (!(await src.finance.livingLimits()).length) return []
  const out: NonNullable<Expenses['living']> = []
  for (const m of months) {
    const l = await src.finance.living({ month: m.month })
    out.push({
      month: l.month,
      rows: l.rows.map((r) => ({
        limitId: r.limitId,
        category: r.category,
        currency: r.currency,
        limit: r.limit,
        spent: r.spent,
        otherCurrencies: { ...r.otherCurrencies },
        ...(r.converted ? { converted: { ...r.converted } } : {})
      })),
      budget: { ...l.budget },
      spent: { ...l.spent }
    })
  }
  return out
}

/** A debt's history, newest first (as Vault lists it), the newest DEBT_HISTORY_MAX entries. */
export async function debtHistory(
  src: S,
  debtId: string
): Promise<NonNullable<DebtItem['history']>> {
  return (await src.debts.history(debtId)).slice(0, DEBT_HISTORY_MAX).map((e) => ({
    id: e.id,
    kind: e.kind,
    at: e.at,
    amount: e.amount,
    delta: e.delta,
    balanceAfter: e.balanceAfter,
    charged: e.charged,
    spent: e.spent,
    spentCurrency: e.spentCurrency,
    forMonth: e.forMonth,
    note: e.note
  }))
}
