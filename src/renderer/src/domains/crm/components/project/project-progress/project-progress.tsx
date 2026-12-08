import { useState, type ReactElement } from 'react'
import type { ProjectSummary } from '@shared/domain/crm'
import { cn } from '@/lib/utils'
import { projectProgress } from '../../../model/project-progress'
import { Meter } from '../../meter'

/**
 * The middle of a project row: a thin bar (paid of the price, hours of the budget, paid of the billed retainer) and
 * its caption — «50% · до 20 грудня»: beside the bar from 16rem (the bar takes the same share in every row), under
 * it when narrower. No bar without something to measure: the caption
 * alone says what is missing («вартість не вказана»). Past the deadline the caption says «мав бути …» in warn.
 */
export function ProjectProgress({ p }: { p: ProjectSummary }): ReactElement {
  const [today] = useState(() => Date.now())
  const { bar, amount, due, full } = projectProgress(p, today)
  return (
    <div className="@container/progress min-w-0">
      <div className="flex min-w-0 flex-col gap-2 @3xs/progress:flex-row @3xs/progress:items-center @3xs/progress:gap-3">
        {bar && (
          <Meter
            value={bar.value}
            max={bar.max}
            label={bar.label}
            className="@3xs/progress:w-1/3 @3xs/progress:shrink-0"
          />
        )}
        <div
          className="line-clamp-2 min-w-0 text-caption text-muted-foreground tabular-nums"
          title={full}
        >
          {amount}
          {due && (
            <>
              {' · '}
              <span className={cn('whitespace-nowrap', due.tone && 'text-warn')}>{due.text}</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
