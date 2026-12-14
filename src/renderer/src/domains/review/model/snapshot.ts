import type { Currency } from '@shared/domain/crm'
import type { WeekSection, WeekSnapshot } from '@shared/domain/review'
import { fmtMinutes, fmtMoneyCompact, plural } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'

/** «12 задач, 1 040 $ на руки, 3 собеседования» — a one-line story of the week. */
export function headline(s: WeekSnapshot): string {
  const metric = (key: string): number =>
    s.sections.flatMap((x) => x.metrics).find((m) => m.key === key)?.value ?? 0
  const parts: string[] = []
  const cards = metric('cardsDone')
  if (cards) parts.push(`${cards} ${plural(cards, ['завдання', 'завдання', 'завдань'])}`)
  // In the base currency like the «На руки» tile below (older snapshots: the first currency with money); compact
  // («100 млн USD») — the exact sum is in that tile's tooltip.
  const base = s.money.inBase?.income
  const net: [string, number | undefined] | undefined = base
    ? base.total > 0
      ? [base.base, base.total]
      : undefined
    : Object.entries(s.money.net).find(([, v]) => (v ?? 0) > 0)
  if (net)
    parts.push(`${base ? '≈ ' : ''}${fmtMoneyCompact(net[1] ?? 0, net[0] as Currency)} на руки`)
  const interviews = metric('interviews')
  if (interviews)
    parts.push(`${interviews} ${plural(interviews, ['співбесіда', 'співбесіди', 'співбесід'])}`)
  const sent = metric('proposals') + metric('applications')
  if (sent) parts.push(`${sent} ${plural(sent, ['відгук', 'відгуки', 'відгуків'])}`)
  const minutes = metric('minutes')
  if (!cards && minutes) parts.push(`${fmtMinutes(minutes)} роботи`)
  // Non-breaking spaces keep "1 собеседование" on one line; lines break only between facts.
  return parts.length
    ? parts
        .slice(0, 3)
        .map((p) => p.replace(/ /g, ' '))
        .join(', ')
    : 'Тихий тиждень'
}

export const isEmpty = (section: WeekSection): boolean =>
  section.metrics.every((m) => !m.value && !m.previous)

/** Up to this many metrics a section takes half a row; more get the whole row. */
const HALF_MAX = 4

/**
 * Half-width sections pair up two per row; a section with more metrics takes a full row, and so does the last
 * half-width one when it would be left alone — every row is filled and its cards are of one height.
 */
export function wideSections(sections: WeekSection[]): Set<string> {
  const wide = new Set(sections.filter((s) => s.metrics.length > HALF_MAX).map((s) => s.id))
  const half = sections.filter((s) => !wide.has(s.id))
  if (half.length % 2) wide.add(half[half.length - 1].id)
  return wide
}

export const hasMoney = (money: WeekSnapshot['money']): boolean =>
  [money.net, money.expenses, money.profit, money.saved, money.repaid].some(
    (v) => moneyEntries(v).length > 0
  )
