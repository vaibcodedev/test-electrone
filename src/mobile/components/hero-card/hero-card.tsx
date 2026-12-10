import type { ReactElement } from 'react'
import { CircleAlert } from 'lucide-react'
import { ProgressLine } from '@/components/common/data/progress-line'
import type { Progress } from '../../model/types'

/**
 * The record's main number on an ink card, like a debt's «Залишок боргу» or a plan's monthly sum in Vault: label and
 * a side note, the number, a caption, a bar. Ink has no status colours (docs/design-system.md §6): a warning is ink
 * text with an icon.
 */
export function HeroCard({
  label,
  value,
  aside,
  caption,
  progress,
  note
}: {
  label: string
  value: string
  aside?: string
  caption?: string
  progress?: Progress
  note?: string
}): ReactElement {
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-ink px-5 py-5 text-ink-foreground">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="min-w-0 text-body font-medium">{label}</h2>
        {aside && <span className="text-caption text-ink-muted">{aside}</span>}
      </div>
      {/* Several currencies: the first is the number, the others under it — never added together. */}
      <div className="selectable flex flex-col gap-1">
        {value.split(' · ').map((part, i) =>
          i === 0 ? (
            <p key={i} className="font-display text-headline tabular-nums wrap-break-word">
              {part}
            </p>
          ) : (
            <p key={i} className="text-lead font-medium tabular-nums">
              + {part}
            </p>
          )
        )}
      </div>
      {caption && <p className="text-caption text-ink-muted">{caption}</p>}
      {progress && (
        <ProgressLine
          value={progress.done}
          total={progress.total}
          states={progress.states}
          label={progress.label}
          continuous={progress.continuous}
          tone="ink"
          wrapLabel
        />
      )}
      {note && (
        <p className="flex items-start gap-2 text-caption">
          <CircleAlert aria-hidden className="mt-px size-4 shrink-0" />
          {note}
        </p>
      )}
    </section>
  )
}
