import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { currentMonth } from '@/lib/format/month'

/** Selected month lives in the URL (?month=yyyy-mm) so it survives navigation between finance pages. */
export function useMonth(): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('month')
  const month = raw && /^\d{4}-\d{2}$/.test(raw) ? raw : currentMonth()
  const setMonth = useCallback(
    (next: string) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          if (next === currentMonth()) p.delete('month')
          else p.set('month', next)
          return p
        },
        { replace: true }
      )
    },
    [setParams]
  )
  return [month, setMonth]
}
