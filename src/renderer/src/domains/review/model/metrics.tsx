import type { ReactNode } from 'react'
import type { WeekMetric } from '@shared/domain/review'
import { fmtHours, fmtMinutes, fmtPercent } from '@/lib/format/format'

/** Tile and badge value: time is compact («1,1 год», never two lines in a narrow tile); `exact` — «1 год 3 хв». */
export function fmtValue(m: Pick<WeekMetric, 'unit'>, v: number, exact = false): string {
  if (m.unit === 'minutes') return exact ? fmtMinutes(v) : fmtHours(v)
  if (m.unit === 'percent') return fmtPercent(v)
  return String(v)
}

/** «Пунктів чек-листів»: a hyphenated word never breaks at its hyphen («чек-» / «листів»). */
export function keepHyphenated(text: string): ReactNode {
  return text.split(/(\S+-\S+)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    )
  )
}

/**
 * Metric tiles of a section by the card's own width: one row when every tile gets room, otherwise rows of equal
 * tiles with no hole (5 → 3 + 2 on a 6-column grid). Static classes: Tailwind only sees literal class names.
 */
export function metricLayout(n: number): { grid: string; tile: (i: number) => string } {
  // Narrower than 24rem (a narrow page) two a row, the odd last tile takes both: three a row cut the labels.
  if (n === 5)
    return {
      grid: 'grid-cols-2 @sm:grid-cols-6 @2xl:grid-cols-5',
      tile: (i) =>
        i < 3
          ? '@sm:col-span-2 @2xl:col-span-1'
          : i === 4
            ? 'col-span-2 @sm:col-span-3 @2xl:col-span-1'
            : '@sm:col-span-3 @2xl:col-span-1'
    }
  if (n === 4) return { grid: 'grid-cols-2 @md:grid-cols-4', tile: () => '' }
  if (n === 3)
    return {
      grid: 'grid-cols-2 @sm:grid-cols-3',
      tile: (i) => (i === 2 ? 'col-span-2 @sm:col-span-1' : '')
    }
  if (n === 2) return { grid: 'grid-cols-2', tile: () => '' }
  return { grid: 'grid-cols-1', tile: () => '' }
}

/** «8 тижнів», «4 тижні», «5 тижнів»: the form of «тиждень» after a number. */
export function trendWeeks(n: number): string {
  const last = n % 10
  const form =
    n % 100 >= 11 && n % 100 <= 14
      ? 'тижнів'
      : last === 1
        ? 'тиждень'
        : last >= 2 && last <= 4
          ? 'тижні'
          : 'тижнів'
  return `${n} ${form}`
}
