import { useMemo, useState } from 'react'
import { addDays } from 'date-fns'
import type { ActiveTimer, TimeRecord, TimerTarget } from '@shared/domain/time'
import { KEEP_PERIOD, useApi } from '@/api/query'
import { dayKey } from '@/lib/format/format'
import { startOfDayMs } from './time-range'

/**
 * Time history of a record, bounded by date: the last 14 days first, `showEarlier` adds a week at a time.
 * Finished records are grouped by local day (newest first); the running one is the timer, not a row.
 */
export function useTimeHistory(target: TimerTarget): {
  days: [string, TimeRecord[]][]
  /** Up to three latest distinct descriptions — quick-start chips. */
  recent: string[]
  running: ActiveTimer | null | undefined
  /** The running timer when it belongs to this record. */
  mine: ActiveTimer | null
  weeksBack: number
  showEarlier: () => void
  isPending: boolean
} {
  const [weeksBack, setWeeksBack] = useState(0)
  const [today] = useState(() => startOfDayMs(Date.now()))
  // Calendar step, not a fixed 24 h: a DST switch inside the range must not shift the start by an hour.
  const from = addDays(today, -(13 + weeksBack * 7)).getTime()
  const { data: entries = [], isPending } = useApi(
    'timer',
    'list',
    { type: target.type, id: target.id, from },
    KEEP_PERIOD
  )
  const { data: running } = useApi('timer', 'running')
  const finished = useMemo(() => entries.filter((e) => e.endedAt !== null), [entries])
  const days = useMemo(() => {
    const map = new Map<string, TimeRecord[]>()
    for (const e of finished) {
      const key = dayKey(e.startedAt)
      map.set(key, [...(map.get(key) ?? []), e])
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [finished])
  const recent = useMemo(
    () => [...new Set(finished.map((e) => e.description.trim()).filter(Boolean))].slice(0, 3),
    [finished]
  )
  return {
    days,
    recent,
    running,
    mine:
      running && running.entityType === target.type && running.entityId === target.id
        ? running
        : null,
    weeksBack,
    showEarlier: () => setWeeksBack((w) => w + 1),
    isPending
  }
}
