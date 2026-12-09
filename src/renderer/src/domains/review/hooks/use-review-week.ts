import { useSearchParams } from 'react-router'
import { addDays } from 'date-fns'
import { dayKey } from '@/lib/format/format'
import { useHotkey } from '@/hooks/nav/use-hotkey'
import { holdFocusPlace } from '@/lib/ui/focus'
import { currentWeekKey, parseKey } from '../model/week'

/**
 * The week on screen: ?week= (none — the current one), stepping by a week with ← / → and back to the current one
 * with T — the same keys as the calendar's «‹ period ›» group; there is no week after the current one.
 */
export function useReviewWeek(): {
  week: string
  isCurrent: boolean
  setWeek: (key: string) => void
  shift: (days: number) => void
} {
  const [params, setParams] = useSearchParams()
  const week = params.get('week') ?? currentWeekKey()
  const isCurrent = week === currentWeekKey()
  const setWeek = (key: string): void =>
    setParams(key === currentWeekKey() ? {} : { week: key }, { replace: true })
  const shift = (days: number): void => setWeek(dayKey(addDays(parseKey(week), days)))
  // The focused control goes with the old week: focus takes the same place in the new one.
  const flip = (days: number): void => {
    const back = holdFocusPlace()
    shift(days)
    back()
  }
  useHotkey('arrowleft', () => flip(-7))
  useHotkey('arrowright', () => {
    if (!isCurrent) flip(7)
  })
  useHotkey('t', () => setWeek(currentWeekKey()))
  return { week, isCurrent, setWeek, shift }
}
