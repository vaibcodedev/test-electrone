import type { BaseMoney, FinanceOverview } from '@shared/domain/finance'
import type { ChartConfig } from '@/components/ui/chart'
import type { ChartTableData } from '@/components/common/data/chart-card'
import { pendingLine } from '@/lib/format/base-money'
import { fmtMoney } from '@/lib/format/format'
import { MONTH_NAMES, monthLabel, monthName } from '@/lib/format/month'

export const SERIES = ['income', 'expenses'] as const
export type YearSeries = (typeof SERIES)[number]

/** Two series → the validated chart-1 / chart-2 pair (dataviz, both themes); the legend says which is which. */
export const yearConfig = {
  income: { label: 'Доходи', color: 'var(--chart-1)' },
  expenses: { label: 'Витрати', color: 'var(--chart-2)' }
} satisfies ChartConfig

export interface YearRow {
  key: string
  /** «Грудень 2026» — the tooltip heading and the table row. */
  full: string
  income: number
  expenses: number
  money: Record<YearSeries, BaseMoney>
}

export function yearRows(months: FinanceOverview['months']): YearRow[] {
  return months.map((m) => ({
    key: m.month,
    full: monthLabel(m.month),
    income: m.inBase.income.total,
    expenses: m.inBase.spent.total,
    money: { income: m.inBase.income, expenses: m.inBase.spent }
  }))
}

/** Anything to draw: a sum, or at least one waiting for its rate. */
export const hasMoney = (rows: YearRow[]): boolean =>
  rows.some(
    (r) => r.income || r.expenses || pendingLine(r.money.income) || pendingLine(r.money.expenses)
  )

/** «Січень — грудень 2026», «Січень 2026 — листопад 2027»: the window named by its first and last month. */
export function windowLabel(rows: YearRow[]): string {
  const first = rows[0]?.key
  const last = rows.at(-1)?.key
  if (!first || !last) return ''
  if (first.slice(0, 4) !== last.slice(0, 4))
    return `${monthLabel(first)} — ${monthLabel(last).toLowerCase()}`
  return `${MONTH_NAMES[Number(first.slice(5)) - 1]} — ${monthName(last)} ${last.slice(0, 4)}`
}

/** Converted from another currency: the sum in the base is approximate («≈»). */
export const approx = (money: BaseMoney): boolean =>
  money.parts.some((p) => p.currency !== money.base)

/** «≈ 8 450,00 ₴» / «8 000,00 ₴». */
export const baseText = (money: BaseMoney): string =>
  `${approx(money) ? '≈ ' : ''}${fmtMoney(money.total, money.base)}`

/** «8 000,00 ₴ · 12,00 $» — what the sum is made of, when more than the base currency went in. */
export function partsText(money: BaseMoney): string | null {
  if (!approx(money)) return null
  return money.parts.map((p) => fmtMoney(p.amount, p.currency)).join(' · ')
}

/** The values for screen readers: one row per month, the exact sums and what still waits for its rate. */
export function yearTable(rows: YearRow[]): ChartTableData {
  const cell = (m: BaseMoney): string => [baseText(m), pendingLine(m)].filter(Boolean).join(', ')
  return {
    slot: 'Місяць',
    columns: SERIES.map((s) => yearConfig[s].label),
    rows: rows.map((r) => ({ label: r.full, cells: SERIES.map((s) => cell(r.money[s])) }))
  }
}
