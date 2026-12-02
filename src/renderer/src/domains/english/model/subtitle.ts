import type { EnglishStats } from '@shared/domain/english'
import { fmtDay, plural } from '@/lib/format/format'

/**
 * Two facts at most: the size of the dictionary, then when the next word comes up (nothing left today). An empty
 * dictionary says nothing here: the empty state below already does.
 */
export function subtitleOf(stats: EnglishStats | undefined): string | undefined {
  if (!stats?.total) return undefined
  const size = `${stats.total} ${plural(stats.total, ['слово', 'слова', 'слів'])}`
  // The streak and today's goal are in the panel below: here only when the next review comes.
  const second =
    !stats.due &&
    (stats.today.reviewsWaiting
      ? 'ліміт повторень на сьогодні вичерпано'
      : stats.nextDueAt && `наступне повторення ${fmtDay(stats.nextDueAt)}`)
  return second ? `${size} · ${second}` : size
}
