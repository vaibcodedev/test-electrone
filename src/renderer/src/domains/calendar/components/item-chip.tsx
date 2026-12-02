import type { ReactElement } from 'react'
import type { CalendarItem } from '@shared/domain/calendar'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { RecordMenu } from '@/components/common/record-menu'
import { itemColor, timeOnDay } from '../model/items'
import { calendarItemMenu } from '../model/menu'

/** A single item inside a month cell. `dim` — a day of the neighbouring month: quieter text, still readable. */
export function ItemChip({
  item,
  day,
  onOpen,
  dim
}: {
  item: CalendarItem
  day: Date
  onOpen: (item: CalendarItem) => void
  dim?: boolean
}): ReactElement {
  const time = timeOnDay(item, day).short
  return (
    <RecordMenu asChild def={calendarItemMenu} record={item} ctx={{ onOpen: () => onOpen(item) }}>
      <Button
        variant="ghost"
        size="xs"
        onClick={(e) => {
          e.stopPropagation()
          onOpen(item)
        }}
        // main already starts the title with its type («Платіж: …»); the bar colour and the legend say it too.
        title={item.title}
        className={cn(
          'h-auto w-full justify-start gap-1.5 rounded-lg px-1.5 py-0.5 text-meta leading-tight font-normal hover:bg-card active:translate-y-0',
          (item.done || dim) && 'text-muted-foreground',
          item.done && 'line-through'
        )}
      >
        {/* The legend's outline: a lime «Подія» bar is invisible on card in the light theme without it. */}
        <span
          className="h-3 w-1 shrink-0 rounded-full ring-1 ring-foreground/20"
          style={{ background: itemColor(item) }}
        />
        {time && <span className="shrink-0 text-muted-foreground tabular-nums">{time}</span>}
        <span className="truncate">{item.title}</span>
      </Button>
    </RecordMenu>
  )
}
