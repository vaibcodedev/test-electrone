import { useEffect, useState } from 'react'

/** Milliseconds until `until`, re-read every second while there is time left; 0 without a deadline. */
export function useTimeLeft(until: number | undefined): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [until])
  return until ? Math.max(0, until - now) : 0
}
