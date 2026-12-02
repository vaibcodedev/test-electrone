import { type ReactElement } from 'react'
import { format } from 'date-fns'
import { Square } from 'lucide-react'
import { toast } from 'sonner'
import type { RunningTimer } from '@shared/domain/crm'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DESC_MAX } from '../../model/time-range'
import { useElapsed } from '../../hooks/use-elapsed'

function Clock({ ms }: { ms: number }): ReactElement {
  const s = Math.floor(ms / 1000)
  const hh = String(Math.floor(s / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return (
    <span className="font-display text-stat-sm leading-none tabular-nums">
      {hh}:{mm}
      <span className="text-muted-foreground">:{ss}</span>
    </span>
  )
}

/** Running timer: calm raised bar, elapsed clock, inline-editable description saved to the entry. */
export function RunningBar({ running }: { running: RunningTimer }): ReactElement {
  const elapsed = useElapsed(running.startedAt)
  const update = useApiMutation('time', 'update', { silent: true })
  // The server drops a timer stopped in under a minute and returns null.
  const stop = useApiMutation('time', 'stop', {
    onSuccess: (entry) =>
      entry ? toast.success('Час записано') : toast.info('Менше хвилини — запис не збережено')
  })
  const [description, setDescription] = useAutosave(running.description, (v) =>
    update.mutate({ id: running.id, patch: { description: v.trim() } })
  )
  return (
    <Card className="flex-row items-center gap-4 bg-card px-5 py-3.5 ring-1 ring-foreground/10">
      <span
        className="size-2 shrink-0 animate-pulse rounded-full bg-lime"
        aria-label="Таймер іде"
      />
      <div className="flex shrink-0 flex-col gap-1">
        <Clock ms={elapsed} />
        <span className="text-meta text-muted-foreground tabular-nums">
          з {format(running.startedAt, 'HH:mm')}
        </span>
      </div>
      <Input
        value={description}
        maxLength={DESC_MAX}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Над чим працюєте? Можна дописати на ходу"
        aria-label="Над чим працюєте"
        className="min-w-0 flex-1"
      />
      {/* A double click must not stop twice («Час записано» + «Менше хвилини…»). */}
      <Button
        variant="outline"
        disabled={stop.isPending}
        onClick={() => !stop.isPending && stop.mutate(undefined)}
      >
        <Square className="fill-current" /> Зупинити
      </Button>
    </Card>
  )
}
