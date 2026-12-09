import { useEffect, useState } from 'react'

/** Milliseconds until `until`, re-read every second until it passes; 0 without a deadline. */
export function useTimeLeft(until: number | undefined): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until) return
    const t = setInterval(() => {
      const at = Date.now()
      setNow(at)
      // The code has expired: nothing more to count.
      if (at >= until) clearInterval(t)
    }, 1000)
    return () => clearInterval(t)
  }, [until])
  return until ? Math.max(0, until - now) : 0
}
