import { useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { recordHref } from '../../lib/route'
import type { Row } from '../../model/sections'
import { EntryCard } from '../entry-card'
import { PendingCard } from '../pending-card'

const rowView = (row: Row, first: boolean): ReactElement =>
  row.type === 'pending' ? (
    <PendingCard item={row.item} />
  ) : row.type === 'header' ? (
    <h2
      className={
        first ? 'px-1 pb-1 font-display text-heading' : 'px-1 pt-5 pb-1 font-display text-heading'
      }
    >
      {row.title}
    </h2>
  ) : (
    <EntryCard href={recordHref(row.section, row.entry.key)} entry={row.entry} />
  )

/** Rows of a section or of search results as record cards under group headings, virtualised: the page itself scrolls. */
export function EntryList({ rows }: { rows: Row[] }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [margin, setMargin] = useState(0)
  useLayoutEffect(() => setMargin(box.current?.offsetTop ?? 0), [rows])
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: (i) => (rows[i].type === 'header' ? 44 : 128),
    getItemKey: (i) => rows[i].id,
    overscan: 6,
    gap: 8,
    scrollMargin: margin
  })
  return (
    <div ref={box} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((v) => (
        <div
          key={v.key}
          data-index={v.index}
          ref={virtualizer.measureElement}
          className="absolute top-0 left-0 w-full"
          style={{ transform: `translateY(${v.start - margin}px)` }}
        >
          {rowView(rows[v.index], v.index === 0)}
        </div>
      ))}
    </div>
  )
}
