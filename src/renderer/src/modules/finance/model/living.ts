import { type LivingRow } from '@shared/domain/finance'
import { fmtMoney } from '@/lib/format/format'

export const NO_ROWS: LivingRow[] = []

/** Sum over the limits per currency: «Витрачено 9 700 ₴ з 28 000 ₴ · 30 $ з 100 $». */
export function totalsText(
  spent: Record<string, number | undefined>,
  budget: Record<string, number | undefined>
): string {
  return Object.entries(budget)
    .map(([c, b]) => `${fmtMoney(spent[c] ?? 0, c)} з ${fmtMoney(b ?? 0, c)}`)
    .join(' · ')
}

/** How far a row is through its limit: the overview shows the fullest first. */
export const share = (r: LivingRow): number => (r.limit > 0 ? r.spent / r.limit : 0)
