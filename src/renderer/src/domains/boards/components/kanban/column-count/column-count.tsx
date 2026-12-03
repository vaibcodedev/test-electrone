import type { ReactElement } from 'react'
import { wipExceeded, type BoardColumn } from '@shared/domain/boards'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { fmtNumber } from '@/lib/format/format'

/**
 * Cards in a column beside its title: «5», with a WIP limit «2 / 3», over it — a `warn` badge with the reason in
 * a tooltip. The same height in every state: the header never jumps.
 */
export function ColumnCount({
  column,
  count
}: {
  column: Pick<BoardColumn, 'isDone' | 'wipLimit'>
  count: number
}): ReactElement {
  // `?? null`: an older main (dev not restarted yet) sends no wipLimit.
  const limit = column.isDone ? null : (column.wipLimit ?? null)
  if (limit === null) {
    return (
      <span className="text-caption font-normal text-muted-foreground tabular-nums">{count}</span>
    )
  }
  const text = `${fmtNumber(count)} / ${fmtNumber(limit)}`
  if (!wipExceeded(column, count)) {
    return (
      <span className="text-caption font-normal text-muted-foreground tabular-nums">
        {text}
        <span className="sr-only"> — ліміт колонки</span>
      </span>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="warn" className="h-5 px-1.5 tabular-nums" data-wip-exceeded>
          {text}
          <span className="sr-only"> — ліміт перевищено</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        Ліміт перевищено: {fmtNumber(count)} з {fmtNumber(limit)}
      </TooltipContent>
    </Tooltip>
  )
}
