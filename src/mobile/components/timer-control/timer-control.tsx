import { useState, type ReactElement } from 'react'
import { Play, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNow } from '../../lib/use-now'
import { elapsed, FORGOTTEN_MS, type PhoneTimer, type TimerTarget } from '../../model/timer'

/**
 * «Старт» / «Стоп» of the phone's timer in a record it can run on (a CRM project, a checklist run), under the
 * heading like the record's other actions. One timer on the phone: starting here stops the other one first, and says
 * so before the tap. A timer running 12 hours or more was most likely forgotten: stopping it (here, or by starting
 * another) asks first, so a forgotten night is never sent to Vault without a word.
 */
export function TimerControl({
  target,
  timer,
  onStart,
  onStop,
  onDiscard
}: {
  target: TimerTarget
  /** The phone's running timer, here or on another record. */
  timer: PhoneTimer | null
  onStart: () => void
  onStop: () => void
  /** Stops a forgotten timer without sending its time. */
  onDiscard: () => void
}): ReactElement {
  const now = useNow()
  const [asking, setAsking] = useState(false)
  const here = !!timer && timer.section === target.section && timer.key === target.key
  const forgotten = !!timer && now - timer.startedAt >= FORGOTTEN_MS
  const confirming = asking && forgotten
  if (here)
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {confirming ? (
            <>
              <Button variant="soft" size="lg" onClick={onStop}>
                <Square /> Записати
              </Button>
              <Button variant="ghost" size="lg" onClick={onDiscard}>
                <X /> Не записувати
              </Button>
            </>
          ) : (
            <Button variant="soft" size="lg" onClick={forgotten ? () => setAsking(true) : onStop}>
              <Square /> Стоп
            </Button>
          )}
          <span className="text-body text-muted-foreground tabular-nums">
            Таймер іде: {elapsed(now - timer.startedAt)}
          </span>
        </div>
        {forgotten && (
          <p role={confirming ? 'alert' : undefined} className="text-caption text-muted-foreground">
            {confirming
              ? 'Записати весь цей час у Vault? «Не записувати» зупинить таймер без запису.'
              : 'Іде понад 12 год — можливо, забули зупинити.'}
          </p>
        )}
      </div>
    )
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="lime"
        size="lg"
        onClick={forgotten && !asking ? () => setAsking(true) : onStart}
      >
        <Play /> {confirming ? 'Так, почати' : 'Старт таймера'}
      </Button>
      {timer && (
        <p role={confirming ? 'alert' : undefined} className="text-caption text-muted-foreground">
          {forgotten
            ? `Таймер на «${timer.title}» іде ${elapsed(now - timer.startedAt)} — він зупиниться, і весь цей час піде у Vault. Не той час? Зупиніть його внизу без запису.`
            : `Таймер на «${timer.title}» зупиниться, його час піде у Vault.`}
        </p>
      )}
    </div>
  )
}
