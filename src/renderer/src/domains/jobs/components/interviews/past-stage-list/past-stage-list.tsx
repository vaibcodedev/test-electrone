import { useEffect, useMemo, useState, type ReactElement } from 'react'
import type { StageWithApplication } from '@shared/domain/jobs'
import { ItemGroup } from '@/components/ui/item'
import { WindowSpacer, useWindowedRows } from '@/components/common/data/window-spacer'
import { presenceProps, type PresenceEntry } from '@/hooks/ui/use-presence-list'
import { INTERVIEW_ROW_ESTIMATE, INTERVIEW_WINDOW_FROM } from '../../../model/constants'
import { StageItem } from '../stage-item'

const entryKey = (e: PresenceEntry<StageWithApplication>): string => e.key

/** A little longer than the unfold (`duration-200` in PRESENCE_CLASS). */
const UNFOLD_MS = 300

/**
 * A new row «enters» only once: the unfold plays when the row is added. A row the window brings back by scrolling is
 * mounted long after, and must not unfold from zero height again (it would be measured at that height too).
 */
function useSettled(
  entries: PresenceEntry<StageWithApplication>[]
): PresenceEntry<StageWithApplication>[] {
  const [settled, setSettled] = useState<unknown>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(entries), UNFOLD_MS)
    return () => window.clearTimeout(timer)
  }, [entries])
  const done = settled === entries
  return useMemo(
    () => (done ? entries.map((e) => (e.entering ? { ...e, entering: false } : e)) : entries),
    [done, entries]
  )
}

/**
 * The history: «Показати раніші» unfolds the next rows under the list instead of dropping them in (the page owns the
 * presence state: `usePresenceList`, a stable array). A long history renders only the rows near the screen.
 */
export function PastStageList({
  entries
}: {
  entries: PresenceEntry<StageWithApplication>[]
}): ReactElement {
  const settled = useSettled(entries)
  const { bodyRef, rows, before, after } = useWindowedRows(
    settled,
    entryKey,
    INTERVIEW_ROW_ESTIMATE + 8,
    { from: INTERVIEW_WINDOW_FROM, overscan: 6 }
  )
  return (
    // The 8px between rows is inside each row (pb-2): a gap would stay while a row unfolds and jump.
    <ItemGroup ref={bodyRef} className="-mb-2">
      <WindowSpacer height={before} />
      {rows.map(({ item: entry, key, measure }) => (
        <div key={key} {...presenceProps(entry)} {...measure}>
          <div className="pb-2">
            <StageItem stage={entry.item} past />
          </div>
        </div>
      ))}
      <WindowSpacer height={after} />
    </ItemGroup>
  )
}
