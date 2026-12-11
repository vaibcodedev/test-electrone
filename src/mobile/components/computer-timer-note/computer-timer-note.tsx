import type { ReactElement } from 'react'
import { ChevronRight, Monitor } from 'lucide-react'
import { fmtDate, fmtDateTime, fmtMinutes } from '@/lib/format/format'
import { Item } from '@/components/ui/item'
import type { ComputerTimer } from '@shared/domain/phone'

/**
 * The timer running on the computer, as the snapshot saw it: read only («станом на» the snapshot — the phone can't
 * know whether it was stopped since). On the home screen it opens its record (`href`); in the record it is a note.
 */
export function ComputerTimerNote({
  timer,
  asOf,
  href
}: {
  timer: ComputerTimer
  /** When the snapshot was made. */
  asOf: number
  href?: string
}): ReactElement {
  const minutes = Math.max(0, Math.round((asOf - timer.startedAt) / 60_000))
  const body = (
    <>
      <Monitor aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-body font-medium">
          На комп’ютері йде таймер{href ? <>: «{timer.title}»</> : null}
        </p>
        <p className="text-caption text-muted-foreground">
          З {fmtDate(timer.startedAt, 'HH:mm')} · станом на {fmtDateTime(asOf)} —{' '}
          {fmtMinutes(minutes)}. Зупинити його можна лише у Vault.
        </p>
      </div>
    </>
  )
  return href ? (
    <Item
      asChild
      variant="muted"
      className="flex-nowrap items-start gap-3 rounded-3xl p-4 active:bg-(--tile-hover) active:inset-ring active:inset-ring-(--card-ring)"
    >
      <a href={href}>
        {body}
        <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      </a>
    </Item>
  ) : (
    <div
      role="status"
      className="flex items-start gap-3 rounded-3xl p-4 inset-ring inset-ring-border"
    >
      {body}
    </div>
  )
}
