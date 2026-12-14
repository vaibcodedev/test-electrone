import { DEBT_KIND_FIELDS, dueLeft, type Debt } from '@shared/domain/debts'
import type { RecordCardFigure } from '@/components/common/record/record-card'
import { fmtDay, fmtMoney, fmtMoneyShort, fmtPercent } from '@/lib/format/format'
import { currentMonth, monthName } from '@/lib/format/month'
import { KIND_LABEL, RATE_PERIOD_LABEL } from './labels'
import { nextLine, overdueLine } from './debt-line'

/** «Кредитка · 36% на рік» — under the debt's name in a list row (who owes whom is the badge beside it). */
export function debtTerms(d: Debt): string {
  // Only a kind that has a rate: a field left from another kind is not shown in the record either.
  const hasRate = (DEBT_KIND_FIELDS[d.kind] as readonly string[]).includes('rate')
  const rate = hasRate && d.rate ? `${fmtPercent(d.rate)} ${RATE_PERIOD_LABEL[d.ratePeriod]}` : null
  return [KIND_LABEL[d.kind], rate].filter(Boolean).join(' · ')
}

export interface DebtProgress {
  /** This month's payment: paid of the required one. Null — nothing to measure (the track stays empty). */
  bar: { value: number; max: number; label: string } | null
  /** The measured part of the caption: «36%». Null without a bar. */
  amount: string | null
  /** The term: «до 25 грудня», «повернути до 1 січня»; a missed one in warn («платіж 2 грудня не внесено»). */
  term: { text: string; warn: boolean }
  /** The whole line with exact sums, for the tooltip. */
  full: string
}

/**
 * The middle of a debt row: how much of this month's payment is in (the same measure as the bar in the record's
 * balance block) and the next term — «36% · до 25 грудня». A debt without a monthly payment, closed or paid «до
 * Станом на» has no bar: the caption says the term alone (nextLine).
 */
export function debtProgress(d: Debt): DebtProgress {
  const missed = overdueLine(d)
  if (d.status !== 'open' || d.required === null || d.required <= 0 || d.paidByStart) {
    const text = missed ?? nextLine(d) ?? 'без графіка платежів'
    return { bar: null, amount: null, term: { text, warn: !!missed }, full: text }
  }
  const money = (n: number): string => fmtMoney(n, d.currency)
  const paid = Math.min(d.paidThisMonth, d.required)
  const label = `За ${monthName(currentMonth())}: сплачено ${money(d.paidThisMonth)} з ≈ ${money(d.required)}`
  const date = d.nextDueAt !== null ? fmtDay(d.nextDueAt) : null
  const text =
    missed ?? (date ? (dueLeft(d) === 0 ? `наступний ${date}` : `до ${date}`) : 'без дати платежу')
  return {
    bar: { value: paid, max: d.required, label },
    amount: fmtPercent(Math.round((paid / d.required) * 100)),
    term: { text, warn: !!missed },
    full: [label, missed ?? nextLine(d)].filter(Boolean).join(' · ')
  }
}

/**
 * The windows of a debt row: «Залишок» (or «Переплата» in warn) and this month's payment still to pay — «Платіж»,
 * «Прострочено» (warn) when its day passed, «сплачено» / «немає» in words. Closed debts: what interest and fees cost.
 * Short sums in the debt's currency, the exact one in the tooltip.
 */
export function debtFigures(d: Debt): RecordCardFigure[] {
  const exact = (n: number): string => fmtMoney(n, d.currency)
  const short = (n: number): string => fmtMoneyShort(n, d.currency)
  const balance: RecordCardFigure =
    d.status === 'overpaid'
      ? { label: 'Переплата', value: short(-d.balance), title: exact(-d.balance), tone: 'warn' }
      : d.status === 'closed'
        ? { label: 'Залишок', value: 'немає', tone: 'muted' }
        : { label: 'Залишок', value: short(d.balance), title: exact(d.balance) }
  if (d.status !== 'open')
    return [
      balance,
      d.charged > 0
        ? { label: 'Відсотки й комісії', value: short(d.charged), title: exact(d.charged) }
        : { label: 'Відсотки й комісії', value: 'не було', tone: 'muted' }
    ]
  const left = dueLeft(d)
  if (left === null) return [balance, { label: 'Платіж', value: 'немає', tone: 'muted' }]
  if (left === 0)
    return [balance, { label: `За ${monthName(currentMonth())}`, value: 'сплачено', tone: 'muted' }]
  const late = d.overdue?.what === 'payment'
  return [
    balance,
    {
      label: late ? 'Прострочено' : 'Платіж',
      // No «≈» in the window: «100 млн USD» has to fit; the tooltip says the sum is approximate.
      value: short(left),
      title: `Ще сплатити ≈ ${exact(left)}`,
      tone: late ? 'warn' : undefined
    }
  ]
}
