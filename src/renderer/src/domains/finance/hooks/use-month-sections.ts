import { KEEP_PERIOD, useApi } from '@/api/query'
import { monthRange } from '@/lib/format/month'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/** What useInPlaceApi marks its queries with (the cards' own failures show in place). */
const IN_PLACE = { inPlaceError: true } as const

/**
 * Whether the cards of a month tab («Витрати», «Доходи») have their data: the same queries the cards make (shared
 * from the cache, with the same options), so the page draws its skeleton until every card can take its real height
 * at once — a card that grew after the one under it had appeared pushed it down. A failed query counts as ready: its
 * card shows the error.
 */
export function useMonthSectionsReady(tab: 'expenses' | 'income', month: string): boolean {
  const [from, to] = monthRange(month)
  const exp = { enabled: tab === 'expenses' }
  const inc = { enabled: tab === 'income' }
  const queries = [
    useApi('finance', 'subscriptionMonth', { month }, { ...KEEP_PERIOD, ...exp }),
    useApi('finance', 'subscriptions', undefined, exp),
    useApi('finance', 'living', { month }, { ...KEEP_PERIOD, ...exp, meta: IN_PLACE }),
    useApi('finance', 'livingLimits', undefined, exp),
    useApi('finance', 'expenses', { from, to }, { ...KEEP_PERIOD, ...exp, meta: IN_PLACE }),
    useApi('finance', 'regularIncomeMonth', { month }, { ...KEEP_PERIOD, ...inc, meta: IN_PLACE }),
    useApi('finance', 'regularIncomes', undefined, inc),
    useApi('finance', 'income', { from, to }, { ...KEEP_PERIOD, ...inc, meta: IN_PLACE }),
    useApi('finance', 'incomes', { from, to }, { ...KEEP_PERIOD, ...inc, meta: IN_PLACE })
  ]
  // Once its skeleton was seen it stays its minimum (no blink): the cards wait for it.
  return !useDelayedSkeleton(
    !queries.every((q) => q.fetchStatus === 'idle' || q.data !== undefined || q.isError)
  )
}

/**
 * The same for «Огляд»: the month's report, the year (chart and balances), the month's regular payments and the rows
 * that appear only with debts or plans — the page shows its skeleton until all its cards can take their real height.
 */
export function useOverviewReady(month: string): boolean {
  const queries = [
    useApi('finance', 'month', { month }, { ...KEEP_PERIOD, meta: IN_PLACE }),
    useApi('finance', 'overview'),
    useApi('finance', 'subscriptionMonth', { month }, KEEP_PERIOD),
    useApi('finance', 'subscriptions'),
    useApi('debts', 'summary'),
    useApi('plans', 'context', undefined, { meta: IN_PLACE }),
    useApi('finance', 'living', { month }, KEEP_PERIOD)
  ]
  return !useDelayedSkeleton(!queries.every((q) => q.data !== undefined || q.isError))
}
