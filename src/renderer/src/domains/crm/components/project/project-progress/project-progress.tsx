import { useState, type ReactElement } from 'react'
import type { ProjectSummary } from '@shared/domain/crm'
import { cn } from '@/lib/utils'
import { projectProgress } from '../../../model/project-progress'
import { Meter } from '@/components/common/data/meter'

/**
 * The middle of a project row: a thin bar across the whole column (paid of the price, hours of the budget, paid of
 * the billed retainer) and one caption line under it — «50% · до 20 грудня». Every row has both, so the column
 * reads as one: with nothing to measure the track is empty and the caption says what is missing («вартість не
 * вказана»). Past the deadline the caption says «мав бути …» in warn.
 */
export function ProjectProgress({ p }: { p: ProjectSummary }): ReactElement {
  const [today] = useState(() => Date.now())
  const { bar, amount, due, full } = projectProgress(p, today)
  return (
    <div className="min-w-0">
      {bar ? (
        <Meter value={bar.value} max={bar.max} label={bar.label} className="mb-2" />
      ) : (
        <div aria-hidden className="mb-2 h-1.5 rounded-full bg-foreground/10" />
      )}
      <div className="truncate text-caption text-muted-foreground tabular-nums" title={full}>
        {amount}
        {due && (
          <>
            {' · '}
            <span className={cn(due.tone && 'text-warn')}>{due.text}</span>
          </>
        )}
      </div>
    </div>
  )
}
