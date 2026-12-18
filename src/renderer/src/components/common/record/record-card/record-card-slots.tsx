import { Children, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { CardDescription } from '@/components/ui/card'
import { SegmentBar } from '@/components/common/data/segment-bar'
import { RecordMenuButton } from '@/components/common/record-menu'
import { useRecordCard } from './record-card-context'
import {
  BADGES_MAX,
  CLAMP,
  PROGRESS_SEGMENTS_MAX,
  PROGRESS_TONE,
  TABLE_SLOT
} from './record-card-model'

interface SlotProps {
  className?: string
  children?: ReactNode
}

/** Nothing to show — no slot at all, so its row collapses (rows have no gap; the margin goes with the slot). */
const empty = (children: ReactNode): boolean => Children.toArray(children).every((c) => c === '')

/** Picture, avatar, icon or preview: a cover on top (`media`), a chip in the corner (`stack`), the left column (`row`). */
export function RecordCardMedia({ className, children }: SlotProps): ReactElement | null {
  const { layout } = useRecordCard()
  if (empty(children)) return null
  return (
    <div
      data-slot="record-card-media"
      className={cn(
        '[grid-area:media] min-w-0',
        // The clip is the frame's (RecordCard.Frame): a palette strip under the picture stays whole.
        layout === 'media' && 'mb-3',
        layout === 'row' && 'mr-3 self-start',
        (layout === 'stack' || layout === 'compact') && 'mb-3 justify-self-start',
        className
      )}
    >
      {children}
    </div>
  )
}

/** One or two lines that tell records apart (markdown already stripped: `mdPreview`). */
export function RecordCardDescription({ className, children }: SlotProps): ReactElement | null {
  const { layout } = useRecordCard()
  if (empty(children)) return null
  return (
    <CardDescription
      data-slot="record-card-description"
      className={cn(
        '[grid-area:desc] mt-1 min-w-0 transition-colors duration-150 ease-soft',
        CLAMP[layout].desc,
        className
      )}
    >
      {children}
    </CardDescription>
  )
}

/**
 * Free content between the text and the footer (a code preview, a list): this row takes the spare height, the
 * content stays at its top (`self-start`: a box stretched to the row shows lines past its own `line-clamp`).
 */
export function RecordCardBody({ className, children }: SlotProps): ReactElement | null {
  const { layout } = useRecordCard()
  if (empty(children)) return null
  return (
    <div
      data-slot="record-card-body"
      className={cn(
        '[grid-area:body] mt-3 min-w-0 self-start',
        layout === 'table' && TABLE_SLOT.body,
        className
      )}
    >
      {children}
    </div>
  )
}

/** Status badges and tags in one wrapping row; past `max` the rest fold into «+N». */
export function RecordCardBadges({
  max = BADGES_MAX,
  className,
  children
}: SlotProps & { max?: number }): ReactElement | null {
  const { layout } = useRecordCard()
  const items = Children.toArray(children)
  if (!items.length) return null
  const hidden = items.length - max
  return (
    <div
      data-slot="record-card-badges"
      className={cn(
        '[grid-area:badges] mt-3 flex min-w-0 flex-wrap items-center gap-1.5',
        layout === 'table' && TABLE_SLOT.badges,
        className
      )}
    >
      {hidden > 0 ? items.slice(0, max) : items}
      {hidden > 0 && <Badge variant="soft">+{hidden}</Badge>}
    </div>
  )
}

/** Progress of the record's items: one segment per item up to 8, nothing at all when there is nothing to count. */
export function RecordCardProgress({
  value,
  total,
  label,
  className
}: {
  value: number
  total: number
  /** «Готово 3 з 5» for screen readers; the visible words go in Meta. */
  label?: string
  className?: string
}): ReactElement | null {
  const { accent } = useRecordCard()
  if (total <= 0) return null
  return (
    <SegmentBar
      value={value}
      total={total}
      segments={Math.min(total, PROGRESS_SEGMENTS_MAX)}
      tone={PROGRESS_TONE[accent]}
      label={label}
      className={cn('[grid-area:progress] mt-3', className)}
    />
  )
}

/** The bottom line: counts, dates, a small action (`subtle xs`). Children are laid out in a row, gap 12. */
export function RecordCardMeta({ className, children }: SlotProps): ReactElement | null {
  if (empty(children)) return null
  return (
    <div
      data-slot="record-card-meta"
      className={cn(
        '[grid-area:meta] mt-1.5 flex min-h-6 min-w-0 items-center gap-3 text-meta text-muted-foreground transition-colors duration-150 ease-soft',
        className
      )}
    >
      {children}
    </div>
  )
}

const CORNER = '-mr-1 ml-2'
/** The corner sits at the top beside a multi-line title; a one-line row centres it with the title. */
// The menu area spans the media row and the title row; a one-line row puts the corner into the title row only (2 / 2), so it
// shares the row with the title and both centre in it.
const CORNER_Y = {
  top: '[grid-area:menu] -mt-0.5 self-start',
  middle: '[grid-area:2/2] self-center'
} as const

/**
 * The top right corner beside the title: «⋯» of the card's record menu (RecordCard `menu`; none without it) and,
 * before it, the card's own icon actions (`IconAction`: copy, open, edit-only pencil) — one row, gap 4.
 * `onHover` — dense lists (kanban, rows beside a record): «⋯» shows on hover, focus inside or with its menu open,
 * so a column of «⋯» doesn't become noise; the right click works as always.
 */
export function RecordCardMenu({
  onHover,
  className,
  children
}: SlotProps & { onHover?: boolean }): ReactElement | null {
  const { accent, layout } = useRecordCard()
  const onInk = accent === 'ink'
  const corner = cn(
    CORNER,
    CORNER_Y[layout === 'compact' ? 'middle' : 'top'],
    layout === 'table' && TABLE_SLOT.menu
  )
  if (empty(children))
    return <RecordMenuButton onInk={onInk} onHover={onHover} className={cn(corner, className)} />
  return (
    <div data-slot="record-card-menu" className={cn(corner, 'flex items-center gap-1', className)}>
      {children}
      <RecordMenuButton onInk={onInk} onHover={onHover} />
    </div>
  )
}
