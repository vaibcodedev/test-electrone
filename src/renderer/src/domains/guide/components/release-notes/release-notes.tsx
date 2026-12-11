import type { ReactElement } from 'react'
import type { ReleaseNotes as Release } from '@shared/domain/whats-new'
import { fmtDayFull } from '@/lib/format/format'
import { noteDay } from '../../model/whats-new'

/** The notes of the releases, newest first: «Версія … · дата», then what changed, in a few words each. */
export function ReleaseNotes({ releases }: { releases: readonly Release[] }): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      {releases.map((r) => (
        <section key={r.version} className="flex flex-col gap-3" aria-label={`Версія ${r.version}`}>
          <h3 className="text-caption font-medium text-muted-foreground">
            Версія {r.version} · {fmtDayFull(noteDay(r.date))}
          </h3>
          <ul className="flex flex-col gap-3">
            {r.items.map((item) => (
              <li key={item.title} className="flex flex-col gap-0.5">
                <span className="text-body font-semibold">{item.title}</span>
                <span className="text-body text-muted-foreground">{item.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
