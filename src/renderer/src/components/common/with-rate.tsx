import type { ReactElement } from 'react'
import { fmtNumber, fmtPercent } from '@/lib/format/format'

/** «12 · 33,3%»: a count with its conversion rate (Funnel, FunnelTable cells). A zero is just «0»: «0 · 0%» is noise. */
export function WithRate({ value, rate }: { value: number; rate: number }): ReactElement {
  if (value === 0) return <>0</>
  return (
    <>
      {fmtNumber(value)} <span className="text-muted-foreground">· {fmtPercent(rate)}</span>
    </>
  )
}
