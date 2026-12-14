import { useState, type ReactElement } from 'react'
import type { ProjectSummary } from '@shared/domain/crm'
import { cn } from '@/lib/utils'
import { projectProgress } from '../../../model/project-progress'
import { Meter } from '@/components/common/data/meter'

/**
 * The middle of a project row: a thin bar across the whole column (paid of the price, hours of the budget, paid of
 * the billed retainer) and one caption line under it — «50% · до 20 грудня». With nothing to measure there is no bar at
 * all (an empty track read as «progress is needed here») and the caption says what is missing («вартість не
 * вказана»). Past the deadline the caption says «мав бути …» in warn.
 */
export function ProjectProgress({ p }: { p: ProjectSummary }): ReactElement {
  const [today] = useState(() => Date.now())
  const { bar, amount, due, full } = projectProgress(p, today)
  return (
    <div className="min-w-0">
      {bar && <Meter value={bar.value} max={bar.max} label={bar.label} className="mb-2" />}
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
