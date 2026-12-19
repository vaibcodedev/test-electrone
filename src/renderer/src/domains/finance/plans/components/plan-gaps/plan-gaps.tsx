import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import type { PlanContext } from '@shared/domain/plans'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { gapsOf } from '../../model/gaps'

/** What the forecast lacks (no income, no living limits), each with a button to the tab that fixes it. */
export function PlanGaps({
  ctx,
  inCard
}: {
  ctx: PlanContext
  /** Inside the empty state's card: a tinted row and a soft button. */
  inCard?: boolean
}): ReactElement | null {
  const navigate = useNavigate()
  const gaps = gapsOf(ctx)
  if (!gaps.length) return null
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Чого бракує для розрахунку">
      {gaps.map((g) => (
        <li
          key={g.to}
          className={cn(
            'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-4 py-2.5 text-left',
            inCard ? 'bg-foreground/5' : 'bg-surface'
          )}
        >
          <span className="min-w-0 flex-1 text-body">{g.text}</span>
          <Button variant={inCard ? 'soft' : 'subtle'} size="sm" onClick={() => navigate(g.to)}>
            {g.action} <ArrowRight />
          </Button>
        </li>
      ))}
    </ul>
  )
}
