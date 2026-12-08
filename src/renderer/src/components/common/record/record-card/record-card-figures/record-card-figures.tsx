import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useRecordCard, type RecordCardState } from '../record-card-context'
import { TABLE_SLOT } from '../record-card-model'

/** How a window reads: `warn` — needs attention (the word says it too), `muted` — a value that is not there yet. */
export type FigureTone = 'default' | 'warn' | 'success' | 'muted'

export interface RecordCardFigure {
  /** «Оплачено», «Прострочено». */
  label: string
  /** Short, already formatted («300,00 USD», «100 млн USD»): one line, ends with «…» past the window. */
  value: ReactNode
  tone?: FigureTone
  /**
   * «+2» after the value: more values behind the main one (other currencies), never cut by the value's «…»; the
   * exact list goes in `title`.
   */
  more?: number
  /** The whole exact value: a hover tooltip and the words a screen reader hears instead of the short value. */
  title?: string
}

/** Paper inside the card's surface (§4); a tint where the card has no paper of its own (ink, lime, a mini-card). */
function windowFill({ accent, archived }: RecordCardState): string {
  if (archived) return 'bg-foreground/5'
  if (accent === 'paper') return 'bg-card'
  return accent === 'ink' ? 'bg-foreground/10' : 'bg-foreground/6'
}

/** Concentric with the card (§4): 28 − 16 (compact) → 12; 28 − 20 → 8 (and the nested and media cards, 24 − 20). */
function windowRadius({ density, accent }: RecordCardState): string {
  return density === 'compact' || accent === 'nested' ? 'rounded-md' : 'rounded-sm'
}

/** Status colours live on paper only: on ink and lime they fail contrast (§6), the label's word carries the meaning. */
function toneClass(tone: FigureTone, accent: RecordCardState['accent']): string {
  if (tone === 'muted') return 'font-normal text-muted-foreground'
  if (tone === 'default' || accent === 'ink' || accent === 'lime') return ''
  return tone === 'warn' ? 'text-warn' : 'text-success'
}

/**
 * Figures of the record at the bottom of the card, full width: small windows «label — value» side by side (one under
 * another when the card is narrow, below 16rem: then each is a single row «label … value»). The card knows nothing
 * about the domain — the tile counts and words the figures. No figures — one window with `empty` («Проєктів ще
 * немає»), or nothing at all. Windows are paper on the card's surface with a radius concentric to the card.
 */
export function RecordCardFigures({
  items,
  empty,
  className
}: {
  items: RecordCardFigure[]
  /** The phrase of a record without figures, in one window of the same height. */
  empty?: ReactNode
  className?: string
}): ReactElement | null {
  const card = useRecordCard()
  if (!items.length && !empty) return null
  const box = cn(
    // Narrow: a row «label … value» (stacked windows of two lines doubled the card); from 16rem — label over value.
    'flex min-h-10 min-w-0 items-center justify-between gap-3 px-3 py-2',
    '@3xs/figures:min-h-14 @3xs/figures:flex-col @3xs/figures:items-start @3xs/figures:justify-center @3xs/figures:gap-0',
    windowFill(card),
    windowRadius(card)
  )
  return (
    <div
      data-slot="record-card-figures"
      className={cn(
        '@container/figures [grid-area:figures] mt-3 min-w-0',
        card.layout === 'table' && TABLE_SLOT.figures,
        className
      )}
    >
      {items.length ? (
        <dl className="grid gap-1.5 @3xs/figures:auto-cols-fr @3xs/figures:grid-flow-col">
          {items.map((f) => {
            const tone = toneClass(f.tone ?? 'default', card.accent)
            // Only the value ends with «…»: «+N» stays outside it, so other currencies are never cut away.
            const shown = (
              <span
                aria-hidden={f.title ? true : undefined}
                className="flex min-w-0 items-baseline"
              >
                <span className="min-w-0 truncate">{f.value}</span>
                {f.more ? (
                  <span className="ml-1 shrink-0 text-meta font-normal text-muted-foreground">
                    +{f.more}
                  </span>
                ) : null}
              </span>
            )
            return (
              <div key={f.label} className={box} title={f.title}>
                <dt
                  className={cn(
                    'shrink-0 text-meta text-muted-foreground @3xs/figures:max-w-full @3xs/figures:truncate',
                    tone
                  )}
                >
                  {f.label}
                </dt>
                <dd
                  className={cn(
                    // Proportional digits: one value per window, no column to line up — and «15 000 USD +4»
                    // fits a card of a 1280 window.
                    'min-w-0 text-lead font-semibold @3xs/figures:max-w-full',
                    tone
                  )}
                >
                  {shown}
                  {f.title && <span className="sr-only">{f.title}</span>}
                </dd>
              </div>
            )
          })}
        </dl>
      ) : (
        <p className={cn(box, 'text-caption text-muted-foreground')}>{empty}</p>
      )}
    </div>
  )
}
