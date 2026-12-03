import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Square } from 'lucide-react'
import { timerRoute } from '@shared/domain/time'
import { useApi } from '@/api/query'
import { useElapsed } from '@/hooks/ui/use-elapsed'
import { fmtElapsed } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useStopTimer } from '../use-stop-timer'

/**
 * The running timer in the title bar, seen from every page: the record's title and the ticking time open the
 * record, ■ stops it. Nothing while no timer runs. A still lime dot, not a pulse: an endless animation would keep
 * every «wait until nothing moves» check busy.
 */
export function TimerPill(): ReactElement | null {
  const { data: run } = useApi('timer', 'running')
  const navigate = useNavigate()
  const stop = useStopTimer()
  const elapsed = useElapsed(run?.startedAt)
  if (!run) return null
  return (
    <ButtonGroup data-timer-pill="" aria-label="Таймер" className="no-drag">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="max-w-64 gap-2 bg-card hover:bg-card/80"
            onClick={() => navigate(timerRoute({ type: run.entityType, id: run.entityId }))}
          >
            <span className="size-2 shrink-0 rounded-full bg-lime" aria-hidden />
            <span className="min-w-0 truncate">{run.title}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {fmtElapsed(elapsed)}
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Відкрити запис таймера</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Стоп"
            className="bg-card hover:bg-card/80"
            disabled={stop.isPending}
            onClick={() => !stop.isPending && stop.mutate(undefined)}
          >
            <Square className="fill-current" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Зупинити таймер</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  )
}
