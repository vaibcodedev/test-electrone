import type { ReactElement, ReactNode } from 'react'
import { FitRow } from '@/components/common/data/fit-row'
import { RecordCard } from '@/components/common/record/record-card'

/**
 * The one bottom row of a text tile (`RecordCard.Meta`, on the card's bottom edge): badges and tags on the left —
 * they give way first (`FitRow`: truncating ones end with «…», the rest that doesn't fit is hidden whole) — and the
 * time on the right, always whole.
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
      <FitRow className="flex-1">{children}</FitRow>
      <span className="shrink-0">{time}</span>
    </RecordCard.Meta>
  )
}
