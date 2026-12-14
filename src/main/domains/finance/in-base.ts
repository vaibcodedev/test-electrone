/**
 * Money of a period in the base currency (convert.ts): every amount at the rate of its own day — a record's fixed rate,
 * else the day's rate Vault keeps; a withdrawal into the base at its own rate. One rule for the month's tiles, the
 * year chart and «Підсумки тижня»: «На руки» = contracts after the fee + other income; «Витрати» = expenses + connects
 * + withdrawal fees; profit = the difference. An amount without a rate yet is kept apart, never added as 0.
 */
import type { Currency } from '@shared/domain/crm'
import {
  baseMinus,
  BaseTally,
  type Expense,
  type ExpenseCategory,
  type Income,
  type IncomeRow,
  type MonthInBase,
  type RateBook
} from '@shared/domain/finance'

export interface BaseFlowSources {
  income(from: number, to: number, book: RateBook): IncomeRow[]
  otherIncome(from: number, to: number, book: RateBook): Income[]
  expensesIn(from: number, to: number, book: RateBook): Expense[]
  creditPurchases(from: number, to: number): { currency: Currency; cost: number; at: number }[]
  withdrawals(
    from: number,
    to: number
  ): { currency: string; fee: number; rate: number; receivedCurrency: string; at: number }[]
}

type Rated = { currency: Currency; inBase?: { rate: number | null } }

export function flowsInBase(
  src: BaseFlowSources,
  from: number,
  to: number,
  book: RateBook
): MonthInBase {
  const base = book.base
  const rateOf = (row: Rated): number | null =>
    row.currency === base ? 1 : (row.inBase?.rate ?? null)
  const received = new BaseTally(base)
  const fees = new BaseTally(base)
  const income = new BaseTally(base)
  const spent = new BaseTally(base)
  const cats = new Map<ExpenseCategory, BaseTally>()
  const spend = (cat: ExpenseCategory, amount: number, c: Currency, rate: number | null): void => {
    spent.add(amount, c, rate)
    cats.set(cat, (cats.get(cat) ?? new BaseTally(base)).add(amount, c, rate))
  }

  for (const i of src.income(from, to, book)) {
    // The fee is taken of the stage itself: at the stage's rate, so gross − fee = net in the base too.
    const rate = rateOf(i)
    received.add(i.gross, i.currency, rate)
    fees.add(i.fee, i.currency, rate)
    income.add(i.net, i.currency, rate)
  }
  for (const i of src.otherIncome(from, to, book)) {
    received.add(i.amount, i.currency, rateOf(i))
    income.add(i.amount, i.currency, rateOf(i))
  }
  for (const e of src.expensesIn(from, to, book)) spend(e.category, e.amount, e.currency, rateOf(e))
  for (const c of src.creditPurchases(from, to))
    spend('connects', c.cost, c.currency, book.rate(c.currency, c.at, 'buy'))
  for (const w of src.withdrawals(from, to))
    spent.add(
      w.fee,
      w.currency as Currency,
      // A withdrawal into the base has its own rate; any other — the rate of its day.
      w.receivedCurrency === base && w.rate > 0 ? w.rate : book.rate(w.currency, w.at, 'sell')
    )

  const inc = income.money()
  const out = spent.money()
  return {
    base,
    received: received.money(),
    fees: fees.money(),
    income: inc,
    spent: out,
    profit: baseMinus(inc, out),
    byCategory: [...cats]
      .map(([category, tally]) => ({ category, money: tally.money() }))
      .sort((a, b) => b.money.total - a.money.total)
  }
}
