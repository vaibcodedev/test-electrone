import type { ReactElement, ReactNode } from 'react'
import { RecordCard } from '@/components/common/record/record-card'

/**
 * The one bottom row of a text tile (`RecordCard.Meta`, on the card's bottom edge): badges and tags on the left —
 * they give way first (`truncate` badges, tags `shrink-[8]`), clipped rather than wrapped — and the time on the right,
 * always whole.
 */
export function TextTileFooter({
  time,
  children
}: {
  /** «8 днів тому» — `fmtRelative(updatedAt)`. */
  time: string
  children?: ReactNode
}): ReactElement {
  return (
    <RecordCard.Meta className="mt-3">
      <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">{children}</span>
      <span className="shrink-0">{time}</span>
    </RecordCard.Meta>
  )
}
