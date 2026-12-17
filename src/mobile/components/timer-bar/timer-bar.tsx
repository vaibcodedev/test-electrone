import { useState, type ReactElement } from 'react'
import { Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { recordHref } from '../../lib/route'
import { useNow } from '../../lib/use-now'
import { elapsed, FORGOTTEN_MS, type PhoneTimer } from '../../model/timer'

/**
 * The phone's running timer, pinned to the bottom of every screen: what it runs on (opens the record), the counter
 * and «Стоп». The counter is now minus the start, so it is right after the app was closed or offline. A timer running
 * 12 hours or more was most likely forgotten: «Стоп» asks first — record all of it, or stop without recording.
 */
export function TimerBar({
  timer,
  onStop,
  onDiscard,
  now: fixedNow,
  confirm = false
}: {
  timer: PhoneTimer
  onStop: () => void
  /** Stops a forgotten timer without sending its time. */
  onDiscard: () => void
  /** Stories and screenshots: a frozen clock. */
  now?: number
  /** Stories: the question about a forgotten timer already asked. */
  confirm?: boolean
}): ReactElement {
  const live = useNow()
  const now = fixedNow ?? live
  const [asking, setAsking] = useState(confirm)
  const forgotten = now - timer.startedAt >= FORGOTTEN_MS
  const confirming = asking && forgotten
  return (
    <section
      aria-label="Таймер"
      className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl items-center gap-3 rounded-3xl bg-ink py-3 pr-3 pl-5 text-ink-foreground shadow-lg"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <a
          href={recordHref(timer.section, timer.key)}
          className="relative z-10 -my-3 truncate py-3 text-caption text-ink-muted underline-offset-4 active:underline"
        >
          {timer.title}
        </a>
        <p
          role="timer"
          aria-live="off"
          className="font-display text-stat leading-tight tabular-nums"
        >
          {elapsed(now - timer.startedAt)}
        </p>
        {forgotten && (
          <p role={confirming ? 'alert' : undefined} className="text-caption text-ink-muted">
            {confirming
              ? 'Записати весь цей час у Vault?'
              : 'Іде понад 12 год — можливо, забули зупинити'}
          </p>
        )}
      </div>
      {confirming ? (
        <div className="flex shrink-0 flex-col gap-2">
          <Button variant="lime" size="lg" onClick={onStop}>
            <Square /> Записати
          </Button>
          <Button variant="code" size="lg" onClick={onDiscard}>
            <X /> Не записувати
          </Button>
        </div>
      ) : (
        <Button variant="lime" size="lg" onClick={forgotten ? () => setAsking(true) : onStop}>
          <Square /> Стоп
        </Button>
      )}
    </section>
  )
}
