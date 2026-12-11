import type { ReactElement } from 'react'
import { Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { recordHref } from '../../lib/route'
import { useNow } from '../../lib/use-now'
import { elapsed, FORGOTTEN_MS, type PhoneTimer } from '../../model/timer'

/**
 * The phone's running timer, pinned to the bottom of every screen: what it runs on (opens the record), the counter
 * and «Стоп». The counter is now minus the start, so it is right after the app was closed or offline.
 */
export function TimerBar({
  timer,
  onStop,
  now: fixedNow
}: {
  timer: PhoneTimer
  onStop: () => void
  /** Stories and screenshots: a frozen clock. */
  now?: number
}): ReactElement {
  const live = useNow()
  const now = fixedNow ?? live
  const forgotten = now - timer.startedAt >= FORGOTTEN_MS
  return (
    <section
      aria-label="Таймер"
      className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl items-center gap-3 rounded-3xl bg-ink py-3 pr-3 pl-5 text-ink-foreground shadow-lg"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <a
          href={recordHref(timer.section, timer.key)}
          className="truncate text-caption text-ink-muted underline-offset-4 active:underline"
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
          <p className="text-caption text-ink-muted">Іде понад 12 год — можливо, забули зупинити</p>
        )}
      </div>
      <Button variant="lime" size="lg" onClick={onStop}>
        <Square /> Стоп
      </Button>
    </section>
  )
}
