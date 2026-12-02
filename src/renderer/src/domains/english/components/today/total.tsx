import type { ReactElement } from 'react'
import { fmtNumber } from '@/lib/format/format'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function Total({
  label,
  value,
  hint
}: {
  label: string
  value: number
  hint: string
}): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          tabIndex={0}
          className="flex cursor-help flex-col gap-0.5 rounded-xl px-1 outline-offset-2"
        >
          <span className="font-display text-stat-sm leading-none tabular-nums">
            {fmtNumber(value)}
          </span>
          <span className="text-meta text-muted-foreground">{label}</span>
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-60">{hint}</TooltipContent>
    </Tooltip>
  )
}
