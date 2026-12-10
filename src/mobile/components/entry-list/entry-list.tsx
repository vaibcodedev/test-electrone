import { useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { recordHref } from '../../lib/route'
import type { Row } from '../../model/sections'

const rowView = (row: Row): ReactElement =>
  row.type === 'header' ? (
    <h2 className="px-1 pt-3 pb-1 text-caption text-muted-foreground">{row.title}</h2>
  ) : (
    <Item asChild variant="muted" size="sm" className="flex-nowrap">
      <a href={recordHref(row.section, row.entry.key)}>
        <ItemContent className="min-w-0">
          <ItemTitle className="line-clamp-2 block text-lead wrap-anywhere">
            {row.entry.title}
          </ItemTitle>
          {row.entry.hint && (
            <ItemDescription className="line-clamp-1 text-caption">
              {row.entry.hint}
            </ItemDescription>
          )}
        </ItemContent>
        {row.entry.aside && (
          <span className="max-w-2/5 shrink-0 text-right text-caption text-muted-foreground">
            {row.entry.aside}
          </span>
        )}
      </a>
    </Item>
  )

/** Rows of a section or of search results, virtualised: the page itself scrolls. */
export function EntryList({ rows }: { rows: Row[] }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [margin, setMargin] = useState(0)
  useLayoutEffect(() => setMargin(box.current?.offsetTop ?? 0), [rows])
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: (i) => (rows[i].type === 'header' ? 40 : 72),
    getItemKey: (i) => rows[i].id,
    overscan: 8,
    gap: 6,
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
          {rowView(rows[v.index])}
        </div>
      ))}
    </div>
  )
}
