import { useState, type ReactElement } from 'react'
import type { ProjectSummary } from '@shared/domain/crm'
import { cn } from '@/lib/utils'
import { projectProgress } from '../../../model/project-progress'
import { Meter } from '../../meter'

/**
 * The middle of a project row: a thin bar (paid of the price, hours of the budget, paid of the billed retainer) and
 * one caption line under it — «50% з 1 200 USD · до 20 грудня». No bar without something to measure: the caption
 * alone says what is missing («вартість не вказана»). Past the deadline the caption says «мав бути …» in warn.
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
