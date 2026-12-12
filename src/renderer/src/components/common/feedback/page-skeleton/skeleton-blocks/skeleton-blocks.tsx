import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import type { SkeletonBlock } from '../page-skeleton-model'

/** The gap between rows of cards (`gap-3`, like PageGrid). */
const GAP = 12

/** Rows of cards (`shape.blocks`), 12px apart like PageGrid (or `space`); each row shares its width by the spans. */
export function SkeletonBlocks({
  rows
}: {
  rows: readonly (readonly SkeletonBlock[])[]
}): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <div
          key={i}
          className="grid items-start gap-3"
          style={{
            gridTemplateColumns: row.map((b) => `minmax(0, ${b.span}fr)`).join(' '),
            marginTop: i > 0 && row[0]?.space !== undefined ? row[0].space - GAP : undefined
          }}
        >
          {row.map((b, j) =>
            b.height ? (
              <div key={j} className="flex flex-col gap-3">
                {[b.height, ...(b.then ?? [])].map((height, k) => (
                  <Skeleton key={k} className="rounded-3xl" style={{ height }} />
                ))}
              </div>
            ) : (
              <div key={j} />
            )
          )}
        </div>
      ))}
    </div>
  )
}
