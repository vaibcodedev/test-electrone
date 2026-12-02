import type { ReactElement } from 'react'
import { plural } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** ↑/↓ commit counter with the meaning spelled out in a tooltip. */
export function CommitsBadge({
  arrow,
  n,
  what
}: {
  arrow: string
  n: number
  what: string
}): ReactElement {
  const text = `${n} ${plural(n, ['коміт', 'коміти', 'комітів'])} ${what}`
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="info" tabIndex={0} aria-label={text}>
          {arrow}
          {n}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}
