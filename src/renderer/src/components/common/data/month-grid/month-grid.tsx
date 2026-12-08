/**
 * Month grid. The grid layout itself is custom (shadcn has no event calendar),
 * but every cell and item is composed of shadcn Card / Button / Badge.
 */
import type { ReactElement } from 'react'
import { eachDayOfInterval, format, isSameMonth, isToday } from 'date-fns'
import { Plus } from 'lucide-react'
import type { CalendarItem } from '@shared/domain/calendar'
import { capitalize, dayKey, LOCALE } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { IconAction } from '@/components/common/actions/icon-action'
import { RecordMenu } from '@/components/common/record-menu'
import { CELL, WEEKDAYS, type MonthDayMenu, type MonthItemMenu } from './month-grid-model'
import { useCellCapacity } from './use-cell-capacity'
import { ItemChip } from './item-chip'
import { MoreItems } from './more-items'

export function MonthGrid({
  cursor,
  from,
  to,
  byDay,
  onDayClick,
  onItemClick,
  itemMenu,
  dayMenu
}: {
  cursor: Date
  from: Date
  to: Date
  byDay: Map<string, CalendarItem[]>
  /** Without it the grid is read-only: no «+ Нова подія», cells don't react to clicks (a board's deadlines). */
  onDayClick?: (day: Date) => void
  onItemClick: (item: CalendarItem) => void
  /** An item's right-click menu (the grid itself knows no domain menus). */
  itemMenu?: MonthItemMenu
  /** A day's right-click menu; only with `onDayClick`, which its «Нова подія» runs. */
  dayMenu?: MonthDayMenu
}): ReactElement {
  const days = eachDayOfInterval({ start: from, end: to })
  const rows = days.length / 7
  const [gridRef, capacity] = useCellCapacity(rows)
  // A table for screen readers (weekday headers, a row per week, a cell per day); the rows are `display: contents`, so the
  // layout is the same CSS grid as before.
  const weeks = Array.from({ length: rows }, (_, i) => days.slice(i * 7, i * 7 + 7))
  return (
    <div
      role="table"
      aria-label={capitalize(format(cursor, 'LLLL yyyy', { locale: LOCALE }))}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div role="row" className="grid grid-cols-7 gap-1.5 pb-1.5">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            role="columnheader"
            className="px-2 text-left text-caption text-muted-foreground"
          >
            {d}
          </div>
        ))}
      </div>
      <div
        role="rowgroup"
        ref={gridRef}
        // A low window (960×640): rows keep CELL.min and the grid scrolls — minmax(0, 1fr) laid the cells over
        // each other.
        // @container/month: a narrow month (the AI chat open) trims the cells' and chips' padding, the titles get it.
        className="@container/month grid min-h-0 flex-1 grid-cols-7 gap-1.5 overflow-y-auto"
        style={{ gridTemplateRows: `repeat(${rows}, minmax(${CELL.min}px, 1fr))` }}
      >
        {weeks.map((week) => (
          <div role="row" key={week[0].toISOString()} className="contents">
            {week.map((day) => {
              const items = byDay.get(dayKey(day)) ?? []
              const inMonth = isSameMonth(day, cursor)
              const today = isToday(day)
              const cell = (
                <Card
                  key={day.toISOString()}
                  role="cell"
                  onClick={onDayClick && (() => onDayClick(day))}
                  className={cn(
                    // overflow-clip (not hidden): never becomes a scroll container, so no flash of a scrollbar on click.
                    // @container/day: a narrow day (small window, AI chat open) shortens «ще 3» to «+3» (MoreItems).
                    'group @container/day gap-0.5 overflow-clip rounded-2xl p-2 transition-colors @max-[40rem]/month:p-1',
                    onDayClick && 'cursor-pointer',
                    // Neighbouring month: no fill and a muted number instead of opacity, so titles keep their contrast.
                    inMonth ? 'bg-surface/60' : 'bg-transparent',
                    // Only a clickable grid reacts to hover; the read-only one (a board's deadlines) stays still.
                    onDayClick && (inMonth ? 'hover:bg-(--tile-hover)' : 'hover:bg-foreground/6'),
                    today && 'bg-surface ring-1 ring-lime/70 ring-inset',
                    // Windows high contrast drops the ring: today is outlined in Highlight.
                    today &&
                      'forced-colors:outline-2 forced-colors:-outline-offset-2 forced-colors:outline-[Highlight]'
                  )}
                >
                  <div className="flex items-center justify-between pb-0.5">
                    {/* Today = filled lime circle (one accent); other days keep the same box so numbers line up. */}
                    <span
                      className={cn(
                        // text-box trims the font's ascender/descender gap, so digits sit in the optical center.
                        'grid size-6 place-items-center rounded-full text-caption leading-none tabular-nums [text-box:trim-both_cap_alphabetic]',
                        !inMonth && 'text-muted-foreground',
                        today && 'bg-lime font-semibold text-lime-foreground',
                        today &&
                          'forced-colors:bg-[Highlight]! forced-colors:text-[HighlightText]! forced-colors:forced-color-adjust-none'
                      )}
                      aria-current={today ? 'date' : undefined}
                    >
                      {format(day, 'd')}
                    </span>
                    {/* «7» alone says nothing to a screen reader: the month and the weekday follow it, unseen. */}
                    <span className="sr-only">
                      {format(day, ' MMMM, EEEE', { locale: LOCALE })}
                    </span>
                    {onDayClick && (
                      <IconAction
                        label={`Нова подія ${format(day, 'd MMMM', { locale: LOCALE })}`}
                        className="text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDayClick(day)
                        }}
                      >
                        <Plus />
                      </IconAction>
                    )}
                  </div>
                  {(() => {
                    // Lines are counted from the real cell height: a fixed 3 overflowed short cells into the rounded corner.
                    const shown = items.length > capacity ? items.slice(0, capacity - 1) : items
                    const rest = items.length - shown.length
                    return (
                      <>
                        {shown.map((item) => (
                          <ItemChip
                            key={item.key}
                            item={item}
                            day={day}
                            onOpen={onItemClick}
                            menu={itemMenu}
                            dim={!inMonth}
                          />
                        ))}
                        {rest > 0 && (
                          <MoreItems
                            day={day}
                            items={items}
                            count={rest}
                            onOpen={onItemClick}
                            menu={itemMenu}
                          />
                        )}
                      </>
                    )
                  })()}
                </Card>
              )
              // Right click on the day itself (not on an item in it): «Нова подія».
              return onDayClick && dayMenu ? (
                <RecordMenu
                  asChild
                  key={day.toISOString()}
                  def={dayMenu}
                  record={day}
                  ctx={{ onNew: () => onDayClick(day) }}
                >
                  {cell}
                </RecordMenu>
              ) : (
                cell
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
