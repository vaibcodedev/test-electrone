import type { ReactElement } from 'react'
import { RecordCard } from '@/components/common/record/record-card'

/**
 * Last tile of the row when there are more boards than fit: the same shape as a board tile, «+N» where the mosaic
 * is, «Усі добірки» as its name; opens the «Усі добірки» dialog.
 */
export function MoreMoodboardsTile({
  count,
  onClick
}: {
  count: number
  onClick: () => void
}): ReactElement {
  return (
    <RecordCard layout="media" density="compact" className="w-44 shrink-0">
      <RecordCard.Media>
        <RecordCard.Frame
          aspect="video"
          className="grid place-items-center bg-foreground/5 font-display text-stat-sm tabular-nums"
        >
          <span aria-hidden>+{count}</span>
        </RecordCard.Frame>
      </RecordCard.Media>
      <RecordCard.Title onOpen={onClick}>
        {/* One name for the screen reader: a hidden tail after visible text was read as «Усі добірки : ще N». */}
        <span aria-hidden>Усі добірки</span>
        <span className="sr-only">Усі добірки: ще {count}</span>
      </RecordCard.Title>
    </RecordCard>
  )
}
