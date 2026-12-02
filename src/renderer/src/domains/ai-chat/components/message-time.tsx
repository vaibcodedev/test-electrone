import type { ReactElement } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { fmtDateTime } from '@/lib/format/format'

/** «14:05», the full date in a tooltip: when it was said, without a timestamp on every line. */
export function MessageTime({ at }: { at: number }): ReactElement {
  const d = new Date(at)
  const short = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time dateTime={d.toISOString()} tabIndex={0} className="rounded-sm tabular-nums">
          {short}
        </time>
      </TooltipTrigger>
      <TooltipContent>{fmtDateTime(at)}</TooltipContent>
    </Tooltip>
  )
}
