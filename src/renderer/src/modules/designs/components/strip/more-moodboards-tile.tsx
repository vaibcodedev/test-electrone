import type { ReactElement } from 'react'
import { Card } from '@/components/ui/card'
import { clickableProps } from '@/lib/platform/clickable'

/** Last tile of the row when there are more boards than fit: «+N», opens «Усі добірки». */
export function MoreMoodboardsTile({
  count,
  onClick
}: {
  count: number
  onClick: () => void
}): ReactElement {
  return (
    <Card
      {...clickableProps(onClick)}
      aria-label={`Усі добірки: ще ${count}`}
      className="tile w-44 shrink-0 items-center justify-center gap-0.5 self-stretch rounded-2xl p-1.5"
    >
      <span className="text-lead font-semibold tabular-nums" aria-hidden>
        +{count}
      </span>
      <span className="text-caption text-muted-foreground" aria-hidden>
        Усі добірки
      </span>
    </Card>
  )
}
