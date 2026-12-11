import type { ReactElement } from 'react'
import { Play, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNow } from '../../lib/use-now'
import { elapsed, type PhoneTimer, type TimerTarget } from '../../model/timer'

/**
 * «Старт» / «Стоп» of the phone's timer in a record it can run on (a CRM project, a checklist run), under the
 * heading like the record's other actions. One timer on the phone: starting here stops the other one first, and says
 * so before the tap.
 */
export function TimerControl({
  target,
  timer,
  onStart,
  onStop
}: {
  target: TimerTarget
  /** The phone's running timer, here or on another record. */
  timer: PhoneTimer | null
  onStart: () => void
  onStop: () => void
}): ReactElement {
  const now = useNow()
  const here = !!timer && timer.section === target.section && timer.key === target.key
  if (here)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="soft" size="lg" onClick={onStop}>
          <Square /> Стоп
        </Button>
        <span className="text-body text-muted-foreground tabular-nums">
          Таймер іде: {elapsed(now - timer.startedAt)}
        </span>
      </div>
    )
  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="lime" size="lg" onClick={onStart}>
        <Play /> Старт таймера
      </Button>
      {timer && (
        <p className="text-caption text-muted-foreground">
          Таймер на «{timer.title}» зупиниться, його час піде у Vault.
        </p>
      )}
    </div>
  )
}
