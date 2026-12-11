import { useEffect, useState } from 'react'

/**
 * The clock for a running counter: ticks every `ms` while the page is shown, and at once when it comes back (a
 * phone stops timers in the background — the value is counted from the time, so it is right again on return).
 */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = (): void => setNow(Date.now())
    const id = window.setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [ms])
  return now
}
