import type { ReactElement } from 'react'
import { Play, Square } from 'lucide-react'
import type { TimerTarget } from '@shared/domain/time'
import { useApi, useApiMutation } from '@/api/query'
import { useElapsed } from '@/hooks/ui/use-elapsed'
import { fmtElapsed } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useStopTimer } from '../use-stop-timer'

/**
 * ▶ / ■ of a record's header (a card): starts the app-wide timer here — a timer running elsewhere stops — or
 * shows this record's running time and stops it. Works while reading: the timer is an action, not an edit.
 */
export function TimerButton({ target }: { target: TimerTarget }): ReactElement {
  const { data: run } = useApi('timer', 'running')
  const mine = run && run.entityType === target.type && run.entityId === target.id ? run : null
  const elapsed = useElapsed(mine?.startedAt)
  const start = useApiMutation('timer', 'start', { successMessage: 'Таймер запущено' })
  const stop = useStopTimer()
  if (mine)
    return (
      <Button
        variant="soft"
        size="sm"
        data-timer-button="running"
        aria-label="Зупинити таймер"
        disabled={stop.isPending}
        onClick={() => !stop.isPending && stop.mutate(undefined)}
      >
        <Square className="fill-current" />
        <span className="tabular-nums">{fmtElapsed(elapsed)}</span>
      </Button>
    )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="soft"
          size="sm"
          data-timer-button="idle"
          disabled={start.isPending || run === undefined}
          onClick={() => !start.isPending && start.mutate(target)}
        >
          <Play className="fill-current" /> Таймер
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {run ? `Зараз іде таймер у «${run.title}» — його буде зупинено` : 'Почати облік часу'}
      </TooltipContent>
    </Tooltip>
  )
}
